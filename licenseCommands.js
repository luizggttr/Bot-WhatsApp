// commands/licenseCommands.js
const LicenseService = require('../services/LicenseService');
const EfiService = require('../services/EfiService');
const { License, Payment, ActivityLog } = require('../models/License');
require('dotenv').config();

class LicenseCommands {
    constructor(client) {
        this.client = client;
        this.ownerNumber = process.env.BOT_OWNER_NUMBER || '557798704631@c.us';
    }

    // ============================================
    // COMANDOS PARA USUÁRIOS
    // ============================================

    // Comando /comprar - Gera cobrança PIX
    async handlePurchase(message) {
    try {
        // Verifica se é um grupo
        if (!message.from.includes('@g.us')) {
            return message.reply('⚠️ Este comando só pode ser usado em grupos.\n\n💡 Adicione o bot ao seu grupo e use /comprar lá.');
        }

        // Obtém informações do grupo e verifica se é admin
        const chat = await message.getChat();
        const grupoId = message.from;
        const autorId = message.author;
        
        // Verifica se o autor é admin do grupo
        const autorEhAdmin = chat.participants
            .some(p => (p.isAdmin || p.isSuperAdmin) && p.id._serialized === autorId);

        if (!autorEhAdmin) {
            return message.reply('❌ Apenas administradores do grupo podem comprar a licença.');
        }

        // Envia mensagem de processamento
        await message.reply('⏳ Gerando cobrança PIX para o grupo...');
        
        // Obtém o número do admin para referência
        const adminNumber = message.author.replace('@c.us', '');
        
        // Cria o pagamento para o grupo
        const { license, payment, pixCopiaECola } = await LicenseService.createPaymentForGroup(
            grupoId, 
            chat.name, 
            adminNumber
        );
        
        // Monta a resposta
        const response = 
            '✅ *COBRANÇA GERADA COM SUCESSO!*\n\n' +
            '🤖 *Bot Sabotador Premium - Licença de Grupo*\n' +
            '━━━━━━━━━━━━━━━━━━━\n\n' +
            `👥 *Grupo:* ${chat.name}\n` +
            `👤 *Membros:* ${chat.participants.length}\n` +
            `📋 *Chave da Licença:* \`${license.key}\`\n` +
            `💰 *Valor:* R$ ${LicenseService.price.toFixed(2)}\n` +
            `⏰ *Validade:* ${LicenseService.durationDays} dias\n` +
            `📍 *Status:* Aguardando pagamento\n\n` +
            '━━━━━━━━━━━━━━━━━━━\n' +
            '📱 *PIX COPIA E COLA:*\n' +
            '━━━━━━━━━━━━━━━━━━━\n\n' +
            `\`\`\`${pixCopiaECola}\`\`\`\n\n` +
            '━━━━━━━━━━━━━━━━━━━\n' +
            '📌 *COMO PAGAR:*\n\n' +
            '1️⃣ Copie o código PIX acima\n' +
            '2️⃣ Abra o app do seu banco\n' +
            '3️⃣ Escolha *Pagar com PIX*\n' +
            '4️⃣ Selecione *PIX Copia e Cola*\n' +
            '5️⃣ Cole o código e confirme\n\n' +
            '✅ *Ativação automática após o pagamento!*\n' +
            '⏱️ *Validade da cobrança:* 1 hora\n\n' +
            '💡 *IMPORTANTE:* Após o pagamento, todos os membros do grupo terão acesso completo ao bot!\n\n' +
            '❓ Dúvidas? Use /suporte';
        
        await message.reply(response);
        
        // Log
        console.log(`[COMMANDS] Cobrança gerada para grupo ${chat.name} (${grupoId})`);
        
    } catch (error) {
        console.error('[COMMANDS] Erro ao gerar cobrança:', error);

        const msg = String(error?.message || error || '');

        let errorMessage = '❌ *ERRO AO GERAR COBRANÇA*\n\n';
        if (msg.includes('EFI')) {
            errorMessage += '⚠️ Sistema de pagamento temporariamente indisponível.\n';
        } else if (msg.includes('licença ativa')) {
            errorMessage += '✅ Este grupo já possui uma licença ativa!\n';
            errorMessage += 'Use /status para verificar.\n';
        } else {
            errorMessage += '🔧 Ocorreu um erro técnico.\n';
        }

        errorMessage += '\n📞 Entre em contato com o suporte: /suporte';
        await message.reply(errorMessage);
        }
    }

    // SUBSTITUIR o método handleStatus
    async handleStatus(message) {
        try {
            // Verifica se é um grupo
            if (!message.from.includes('@g.us')) {
                return message.reply('⚠️ Use este comando em um grupo para ver o status da licença do grupo.');
            }

            const grupoId = message.from;
            const chat = await message.getChat();
            const licenseCheck = await LicenseService.checkGroupLicense(grupoId);
            
            let response = '📊 *STATUS DA LICENÇA DO GRUPO*\n';
            response += '━━━━━━━━━━━━━━━━━━━\n\n';
            response += `👥 *Grupo:* ${chat.name}\n`;
            response += `👤 *Membros:* ${chat.participants.length}\n\n`;
            
            if (licenseCheck.valid) {
                const { license, daysRemaining, expiresAt } = licenseCheck;
                
                // Emoji baseado nos dias restantes
                let statusEmoji = '✅';
                if (daysRemaining <= 3) statusEmoji = '🔴';
                else if (daysRemaining <= 7) statusEmoji = '🟡';
                else statusEmoji = '🟢';
                
                response += `${statusEmoji} *Status:* ATIVA\n\n`;
                response += `📋 *Chave:* \`${license.key}\`\n`;
                response += `📅 *Ativada em:* ${new Date(license.activatedAt).toLocaleDateString('pt-BR')}\n`;
                response += `📅 *Expira em:* ${expiresAt}\n`;
                response += `⏰ *Dias restantes:* ${daysRemaining} dias\n`;
                
                if (license.purchasedBy) {
                    response += `👤 *Comprada por:* ${license.purchasedBy}\n`;
                }
                
                if (license.renewalCount > 0) {
                    response += `🔄 *Renovações:* ${license.renewalCount}\n`;
                }
                
                // Barra de progresso
                const totalDays = LicenseService.durationDays;
                const usedDays = totalDays - daysRemaining;
                const percentage = Math.round((usedDays / totalDays) * 100);
                const blocks = Math.round(percentage / 10);
                const progressBar = '█'.repeat(blocks) + '░'.repeat(10 - blocks);
                
                response += `\n📊 *Uso:* [${progressBar}] ${percentage}%\n`;
                
                if (licenseCheck.needsRenewal) {
                    response += '\n⚠️ *Sua licença está próxima do vencimento!*\n';
                    response += '💳 Use /comprar para renovar.\n';
                }
                
            } else if (licenseCheck.exempt) {
                response += '👑 *Status:* GRUPO ISENTO\n\n';
                response += '✨ Este grupo possui acesso especial.\n';
                response += '🔓 Todos os recursos liberados.\n';
                
            } else if (licenseCheck.bypass) {
                response += '🔧 *Status:* MODO DE TESTE\n\n';
                response += '⚙️ Sistema de licenças desativado.\n';
                response += '✅ Acesso liberado temporariamente.\n';
                
            } else {
                response += '❌ *Status:* SEM LICENÇA\n\n';
                response += `📋 *Motivo:* ${licenseCheck.reason}\n\n`;
                response += '💰 *Como adquirir:*\n';
                response += `• Valor: R$ ${LicenseService.price.toFixed(2)}\n`;
                response += `• Duração: ${LicenseService.durationDays} dias\n`;
                response += '• Use /comprar para gerar o PIX\n';
                response += '• Apenas admins podem comprar\n';
                
                if (licenseCheck.expiredAt) {
                    response += `\n📅 *Expirou em:* ${licenseCheck.expiredAt}\n`;
                }
            }
            
            response += '\n━━━━━━━━━━━━━━━━━━━\n';
            response += '❓ Dúvidas? Use /suporte';
            
            await message.reply(response);
            
        } catch (error) {
            console.error('[COMMANDS] Erro ao verificar status:', error);
            await message.reply('❌ Erro ao verificar status. Tente novamente.');
        }
    }

    // Comando /licenca - Informações sobre licenças
    async handleLicenseInfo(message) {
        const response = 
            '🤖 *BOT SABOTADOR PREMIUM*\n' +
            '━━━━━━━━━━━━━━━━━━━━\n\n' +
            '✨ *Recursos Premium:*\n' +
            '• Todos os comandos liberados\n' +
            '• Sem limites de uso\n' +
            '• Suporte prioritário\n' +
            '• Atualizações automáticas\n' +
            '• Comandos exclusivos\n' +
            '• Personalização avançada\n\n' +
            '💰 *Planos Disponíveis:*\n' +
            `• Mensal: R$ ${LicenseService.price.toFixed(2)} (30 dias)\n\n` +
            '🎁 *Benefícios:*\n' +
            '• Ativação instantânea\n' +
            '• Pagamento via PIX\n' +
            '• Renovação simplificada\n' +
            '• Histórico de uso\n\n' +
            '📱 *Comandos de Licença:*\n' +
            '• /comprar - Adquirir licença\n' +
            '• /status - Verificar situação\n' +
            '• /suporte - Obter ajuda\n\n' +
            '━━━━━━━━━━━━━━━━━━━━\n' +
            '🔒 *Segurança e Privacidade*\n' +
            'Seus dados estão protegidos.\n' +
            'Pagamento processado pela EFI Bank.';
        
        await message.reply(response);
    }

    // Comando /suporte - Informações de suporte
    async handleSupport(message) {
        const response = 
            '📞 *SUPORTE BOT SABOTADOR*\n' +
            '━━━━━━━━━━━━━━━━━━━━\n\n' +
            '👤 *Atendimento:*\n' +
            '• WhatsApp: wa.me/557798704631\n' +
            '• Horário: Segunda a Sexta\n' +
            '• Resposta em até 24h\n\n' +
            '❓ *Dúvidas Frequentes:*\n\n' +
            '📱 *Como ativar minha licença?*\n' +
            '→ Após o pagamento, a ativação é automática.\n\n' +
            '⏰ *Quanto tempo demora?*\n' +
            '→ Geralmente em até 2 minutos.\n\n' +
            '🔄 *Como renovar?*\n' +
            '→ Use /comprar quando faltar 5 dias.\n\n' +
            '💳 *Formas de pagamento?*\n' +
            '→ Apenas PIX no momento.\n\n' +
            '🔧 *Problemas comuns:*\n' +
            '• Pagamento não reconhecido\n' +
            '• Licença não ativada\n' +
            '• Erro ao gerar PIX\n\n' +
            '━━━━━━━━━━━━━━━━━━━━\n' +
            '💬 Envie sua dúvida diretamente!';
        
        await message.reply(response);
    }

    // ============================================
    // COMANDOS ADMINISTRATIVOS
    // ============================================

    // Verifica se é o dono do bot
    isOwner(message) {
        const sender = message.from || message.author;
        return sender === this.ownerNumber;
    }

    // Comando /stats - Estatísticas do sistema (Admin)
    async handleStats(message) {
        if (!this.isOwner(message)) {
            return message.reply('❌ Comando exclusivo para administradores.');
        }

        try {
            const stats = await LicenseService.getStatistics();
            const efiStatus = await EfiService.checkServiceStatus();
            
            let response = '📊 *ESTATÍSTICAS DO SISTEMA*\n';
            response += '━━━━━━━━━━━━━━━━━━━━\n\n';
            
            response += '📋 *LICENÇAS:*\n';
            response += `• Total: ${stats.licenses.total}\n`;
            response += `• Ativas: ${stats.licenses.active} 🟢\n`;
            response += `• Expiradas: ${stats.licenses.expired} 🔴\n`;
            response += `• Pendentes: ${stats.licenses.pending} 🟡\n`;
            response += `• Suspensas: ${stats.licenses.suspended} ⚫\n\n`;
            
            response += '💰 *FINANCEIRO:*\n';
            response += `• Receita atual: R$ ${stats.financial.currentRevenue.toFixed(2)}\n`;
            response += `• Pendente: R$ ${stats.financial.pendingRevenue.toFixed(2)}\n`;
            response += `• Total potencial: R$ ${stats.financial.totalPotential.toFixed(2)}\n`;
            response += `• Valor por licença: R$ ${stats.financial.pricePerLicense.toFixed(2)}\n\n`;
            
            response += '⚙️ *SISTEMA:*\n';
            response += `• Cache: ${stats.cache.size} licenças\n`;
            response += `• EFI Status: ${efiStatus.success ? '✅ Online' : '❌ Offline'}\n`;
            response += `• Ambiente: ${efiStatus.environment || 'N/A'}\n`;
            response += `• PIX Key: ${efiStatus.pixKey || 'N/A'}\n`;
            
            await message.reply(response);
            
        } catch (error) {
            console.error('[COMMANDS] Erro ao obter estatísticas:', error);
            await message.reply('❌ Erro ao obter estatísticas.');
        }
    }

    // Comando /ativar - Ativa licença manualmente (Admin)
    async handleActivate(message) {
        if (!this.isOwner(message)) {
            return message.reply('❌ Comando exclusivo para administradores.');
        }

        const parts = message.body.split(' ');
        if (parts.length < 2) {
            return message.reply('❓ Uso: /ativar [número ou @menção]');
        }

        try {
            let phoneNumber;
            
            // Verifica se é menção
            if (message.mentionedIds && message.mentionedIds.length > 0) {
                phoneNumber = message.mentionedIds[0].replace('@c.us', '');
            } else {
                phoneNumber = parts[1].replace(/\D/g, '');
            }

            // Cria e ativa licença
            const license = await LicenseService.createLicense(phoneNumber);
            await LicenseService.activateLicense(license.id, 'MANUAL_ACTIVATION');
            
            await message.reply(
                '✅ *Licença ativada manualmente!*\n\n' +
                `📱 Número: ${phoneNumber}\n` +
                `🔑 Chave: ${license.key}\n` +
                `📅 Válida por: ${LicenseService.durationDays} dias`
            );
            
        } catch (error) {
            console.error('[COMMANDS] Erro ao ativar licença:', error);
            await message.reply(`❌ Erro: ${error.message}`);
        }
    }

    // Comando /suspender - Suspende licença (Admin)
    async handleSuspend(message) {
        if (!this.isOwner(message)) {
            return message.reply('❌ Comando exclusivo para administradores.');
        }

        const parts = message.body.split(' ');
        if (parts.length < 2) {
            return message.reply('❓ Uso: /suspender [número] [motivo]');
        }

        try {
            const phoneNumber = parts[1].replace(/\D/g, '');
            const reason = parts.slice(2).join(' ') || 'Suspensa pelo administrador';
            
            await LicenseService.suspendLicense(phoneNumber, reason);
            
            await message.reply(
                '⚫ *Licença suspensa!*\n\n' +
                `📱 Número: ${phoneNumber}\n` +
                `📝 Motivo: ${reason}`
            );
            
        } catch (error) {
            console.error('[COMMANDS] Erro ao suspender licença:', error);
            await message.reply(`❌ Erro: ${error.message}`);
        }
    }

    // Comando /confirmar - Confirma pagamento manualmente (Admin)
    async handleConfirmPayment(message) {
        if (!this.isOwner(message)) {
            return message.reply('❌ Comando exclusivo para administradores.');
        }

        const parts = message.body.split(' ');
        if (parts.length < 2) {
            return message.reply('❓ Uso: /confirmar [txid]');
        }

        try {
            const txid = parts[1];
            const success = await LicenseService.confirmPayment(txid);
            
            if (success) {
                await message.reply('✅ Pagamento confirmado e licença ativada!');
            } else {
                await message.reply('❌ Pagamento não encontrado ou já processado.');
            }
            
        } catch (error) {
            console.error('[COMMANDS] Erro ao confirmar pagamento:', error);
            await message.reply(`❌ Erro: ${error.message}`);
        }
    }

    // Comando /listar - Lista licenças (Admin)
    async handleListLicenses(message) {
        if (!this.isOwner(message)) {
            return message.reply('❌ Comando exclusivo para administradores.');
        }

        try {
            const licenses = await License.findAll({
                where: { status: 'active' },
                limit: 10,
                order: [['expiresAt', 'ASC']]
            });

            if (licenses.length === 0) {
                return message.reply('📋 Nenhuma licença ativa no momento.');
            }

            let response = '📋 *LICENÇAS ATIVAS*\n';
            response += '━━━━━━━━━━━━━━━━━━━━\n\n';

            for (const license of licenses) {
                const expiresAt = new Date(license.expiresAt);
                const daysRemaining = Math.ceil((expiresAt - new Date()) / (1000 * 60 * 60 * 24));
                
                response += `📱 ${license.phoneNumber}\n`;
                response += `🔑 ${license.key}\n`;
                response += `📅 Expira: ${expiresAt.toLocaleDateString('pt-BR')} (${daysRemaining}d)\n`;
                response += '─────────────\n';
            }

            response += `\n📊 Total: ${licenses.length} licenças`;
            
            await message.reply(response);
            
        } catch (error) {
            console.error('[COMMANDS] Erro ao listar licenças:', error);
            await message.reply('❌ Erro ao listar licenças.');
        }
    }

    // Comando /broadcast - Envia mensagem para todos com licença (Admin)
    async handleBroadcast(message) {
        if (!this.isOwner(message)) {
            return message.reply('❌ Comando exclusivo para administradores.');
        }

        const text = message.body.replace('/broadcast ', '').trim();
        if (!text) {
            return message.reply('❓ Uso: /broadcast [mensagem]');
        }

        try {
            const licenses = await License.findAll({
                where: { status: 'active' }
            });

            await message.reply(`📢 Enviando broadcast para ${licenses.length} usuários...`);

            let sent = 0;
            let failed = 0;

            for (const license of licenses) {
                try {
                    await this.client.sendMessage(
                        license.phoneNumber + '@c.us',
                        `📢 *MENSAGEM DO SISTEMA*\n\n${text}`
                    );
                    sent++;
                    await new Promise(resolve => setTimeout(resolve, 1000)); // Delay
                } catch (err) {
                    failed++;
                }
            }

            await message.reply(
                `✅ Broadcast concluído!\n\n` +
                `📤 Enviados: ${sent}\n` +
                `❌ Falhas: ${failed}`
            );
            
        } catch (error) {
            console.error('[COMMANDS] Erro no broadcast:', error);
            await message.reply('❌ Erro ao enviar broadcast.');
        }
    }
}

module.exports = LicenseCommands;