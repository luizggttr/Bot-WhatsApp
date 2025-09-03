// commands/backupCommands.js
const BackupService = require('../services/backupService');
const path = require('path');

class BackupCommands {
    constructor() {
        this.ownerNumber = process.env.BOT_OWNER_NUMBER || '557798704631@c.us';
    }

    isOwner(message) {
        return message.from === this.ownerNumber;
    }

    async handleBackup(message) {
        if (!this.isOwner(message)) {
            return message.reply('⚠️ Apenas o administrador pode executar backups.');
        }
        
        const processingMsg = await message.reply('🔄 Processando backup...');
        
        try {
            const result = await BackupService.performBackup();
            
            if (result.success) {
                if (result.local) {
                    await message.reply(
                        '✅ *Backup local salvo!*\n\n' +
                        `📁 Arquivo: ${path.basename(result.path)}\n` +
                        '⚠️ Configure o Google Drive para backup na nuvem'
                    );
                } else {
                    const emoji = result.action === 'atualizado' ? '🔄' : '✨';
                    await message.reply(
                        `${emoji} *Backup ${result.action} com sucesso!*\n\n` +
                        `☁️ Google Drive\n` +
                        `📎 Link: ${result.file.webViewLink}\n` +
                        `📦 Tamanho: ${(result.file.size / 1024 / 1024).toFixed(2)} MB\n` +
                        `📅 Última atualização: ${new Date().toLocaleString('pt-BR')}`
                    );
                }
            }
            
            await processingMsg.delete(true);
            
        } catch (error) {
            await message.reply(`❌ Erro ao fazer backup: ${error.message}`);
        }
    }

    async handleInfoBackup(message) {
        if (!this.isOwner(message)) {
            return message.reply('⚠️ Apenas o administrador pode ver informações do backup.');
        }
        
        try {
            const info = await BackupService.getBackupInfo();
            
            if (!info.success) {
                return message.reply('❌ ' + info.message);
            }
            
            const backup = info.backup;
            const modified = new Date(backup.modifiedTime || backup.createdTime);
            const size = (parseInt(backup.size) / 1024 / 1024).toFixed(2);
            
            await message.reply(
                '📦 *INFORMAÇÕES DO BACKUP*\n\n' +
                `📁 Arquivo: ${backup.name}\n` +
                `📅 Última atualização: ${modified.toLocaleString('pt-BR')}\n` +
                `📦 Tamanho: ${size} MB\n` +
                `🔗 Link: ${backup.webViewLink}`
            );
            
        } catch (error) {
            await message.reply(`❌ Erro: ${error.message}`);
        }
    }
}

module.exports = BackupCommands;