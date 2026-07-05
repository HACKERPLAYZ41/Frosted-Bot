const { PermissionFlagsBits, EmbedBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');
const Database = require('../utils/db');
const Embeds = require('../utils/embeds');

module.exports = {
    name: 'interactionCreate',
    async execute(interaction, client) {
        try {
            // 1. Slash Commands Handling
            if (interaction.isChatInputCommand()) {
                const command = client.commands.get(interaction.commandName);
                if (!command) return;

                try {
                    await command.execute(interaction);
                } catch (error) {
                    console.error(`Error executing slash command ${interaction.commandName}:`, error);
                    const reply = { content: '❌ There was an error executing this command!', ephemeral: true };
                    if (interaction.replied || interaction.deferred) {
                        await interaction.followUp(reply);
                    } else {
                        await interaction.reply(reply);
                    }
                }
                return;
            }

            // 2. Button Interactions Handling
            if (interaction.isButton()) {
                const customId = interaction.customId;

                // Create Ticket Button
                if (customId === 'ticket_create') {
                    // Cooldown/spam check: max 1 open ticket per buyer
                    if (Database.hasOpenTicket(interaction.user.id)) {
                        return interaction.reply({
                            content: '❌ You already have an open ticket. Please complete or close your existing ticket first before creating a new one.',
                            ephemeral: true
                        });
                    }

                    await interaction.deferReply({ ephemeral: true });

                    const categoryId = process.env.TICKET_CATEGORY_ID;
                    const adminRole = process.env.ADMIN_ROLE_ID;
                    const builderRole = process.env.BUILDER_ROLE_ID;

                    const guild = interaction.guild;
                    const everyoneRole = guild.roles.everyone;

                    // Set up permission overwrites
                    const permissionOverwrites = [
                        {
                            id: everyoneRole.id,
                            deny: [PermissionFlagsBits.ViewChannel]
                        },
                        {
                            id: interaction.user.id,
                            allow: [
                                PermissionFlagsBits.ViewChannel,
                                PermissionFlagsBits.SendMessages,
                                PermissionFlagsBits.ReadMessageHistory,
                                PermissionFlagsBits.EmbedLinks,
                                PermissionFlagsBits.AttachFiles
                            ]
                        }
                    ];

                    if (adminRole) {
                        permissionOverwrites.push({
                            id: adminRole,
                            allow: [
                                PermissionFlagsBits.ViewChannel,
                                PermissionFlagsBits.SendMessages,
                                PermissionFlagsBits.ReadMessageHistory,
                                PermissionFlagsBits.EmbedLinks,
                                PermissionFlagsBits.AttachFiles
                            ]
                        });
                    }

                    if (builderRole) {
                        permissionOverwrites.push({
                            id: builderRole,
                            allow: [
                                PermissionFlagsBits.ViewChannel,
                                PermissionFlagsBits.SendMessages,
                                PermissionFlagsBits.ReadMessageHistory,
                                PermissionFlagsBits.EmbedLinks,
                                PermissionFlagsBits.AttachFiles
                            ]
                        });
                    }

                    // Create private ticket channel
                    const channel = await guild.channels.create({
                        name: `ticket-${interaction.user.username.substring(0, 15)}`,
                        type: 0, // GuildText
                        parent: categoryId || null,
                        permissionOverwrites
                    });

                    // Persist ticket state in database
                    Database.createTicket(channel.id, interaction.user.id);

                    // Send welcome message in ticket
                    const welcome = Embeds.buildTicketWelcome(interaction.user);
                    await channel.send({
                        content: `Welcome <@${interaction.user.id}>!`,
                        embeds: welcome.embeds,
                        components: welcome.components
                    });

                    return interaction.editReply({
                        content: `✅ Ticket channel created successfully! View here: <#${channel.id}>`
                    });
                }

                // Claim Ticket Button
                if (customId === 'ticket_claim') {
                    const ticket = Database.getTicket(interaction.channelId);
                    if (!ticket) {
                        return interaction.reply({ content: '❌ Ticket record not found in database.', ephemeral: true });
                    }

                    const builderRole = process.env.BUILDER_ROLE_ID;
                    const adminRole = process.env.ADMIN_ROLE_ID;

                    const isBuilder = builderRole && interaction.member.roles.cache.has(builderRole);
                    const isAdmin = (adminRole && interaction.member.roles.cache.has(adminRole)) || interaction.member.permissions.has(PermissionFlagsBits.Administrator);

                    if (!isBuilder && !isAdmin) {
                        return interaction.reply({
                            content: '❌ Only members with the **Builder** or **Admin** role can claim tickets.',
                            ephemeral: true
                        });
                    }

                    if (ticket.status !== 'open') {
                        return interaction.reply({
                            content: '❌ This ticket has already been claimed or processed.',
                            ephemeral: true
                        });
                    }

                    // Update DB record
                    Database.claimTicket(interaction.channelId, interaction.user.id);

                    // Edit channel permission: Remove builder role and grant access specifically to claimer
                    if (builderRole) {
                        await interaction.channel.permissionOverwrites.edit(builderRole, {
                            ViewChannel: false
                        });
                    }
                    await interaction.channel.permissionOverwrites.edit(interaction.user.id, {
                        ViewChannel: true,
                        SendMessages: true,
                        ReadMessageHistory: true,
                        EmbedLinks: true,
                        AttachFiles: true
                    });

                    // Edit welcome embed to show claimed status
                    const welcomeEmbed = EmbedBuilder.from(interaction.message.embeds[0])
                        .setDescription(`Welcome <@${ticket.buyerId}>! This ticket has been claimed by <@${interaction.user.id}>.\n\nOnly the buyer, administrators, and the claimed builder can view this channel.`)
                        .setFooter({ text: `Claimed by ${interaction.user.tag}` });

                    await interaction.message.edit({
                        embeds: [welcomeEmbed],
                        components: [] // Removes buttons
                    });

                    return interaction.reply({
                        content: `🛠️ Ticket successfully claimed by <@${interaction.user.id}>!`
                    });
                }

                // Payment and transaction confirmation buttons
                if (customId.startsWith('tx_')) {
                    const parts = customId.split('_');
                    const action = parts[1]; // confirm, deny, add
                    const subAction = parts[2]; // payment, purchase, note, etc.
                    
                    let txId = '';
                    if (action === 'add' && subAction === 'note') {
                        txId = customId.replace('tx_add_note_', '');
                    } else if (action === 'confirm' && subAction === 'payment') {
                        txId = customId.replace('tx_confirm_payment_', '');
                    } else if (action === 'confirm' && subAction === 'purchase') {
                        txId = customId.replace('tx_confirm_purchase_', '');
                    } else if (action === 'deny') {
                        txId = customId.replace('tx_deny_', '');
                    }

                    const tx = Database.getTransaction(txId);
                    if (!tx) {
                        return interaction.reply({ content: '❌ Transaction record not found in database.', ephemeral: true });
                    }

                    const adminRole = process.env.ADMIN_ROLE_ID;
                    const isWorker = interaction.user.id === tx.workerId;
                    const isBuyer = interaction.user.id === tx.buyerId;
                    const isAdmin = (adminRole && interaction.member.roles.cache.has(adminRole)) || interaction.member.permissions.has(PermissionFlagsBits.Administrator);

                    // A. Confirm Payment Received (Worker/Admin only)
                    if (action === 'confirm' && subAction === 'payment') {
                        if (!isWorker && !isAdmin) {
                            return interaction.reply({ content: '❌ Only the assigned worker or an admin can confirm payment.', ephemeral: true });
                        }
                        if (tx.status !== 'awaiting_payment') {
                            return interaction.reply({ content: '❌ Order is not in awaiting payment status.', ephemeral: true });
                        }

                        // Show confirmation modal to verify the amount
                        const modal = new ModalBuilder()
                            .setCustomId(`tx_confirm_payment_modal_${txId}`)
                            .setTitle(`Confirm Amount - ${txId}`);

                        const amountInput = new TextInputBuilder()
                            .setCustomId('confirm_amount')
                            .setLabel('Type the price to confirm payment:')
                            .setStyle(TextInputStyle.Short)
                            .setPlaceholder(`Enter ${tx.price}`)
                            .setValue(tx.price.toString())
                            .setRequired(true);

                        modal.addComponents(new ActionRowBuilder().addComponents(amountInput));
                        return interaction.showModal(modal);
                    }

                    // B. Confirm Purchase (Buyer/Worker/Admin)
                    if (action === 'confirm' && subAction === 'purchase') {
                        if (!isBuyer && !isWorker && !isAdmin) {
                            return interaction.reply({ content: '❌ Only the buyer, assigned worker, or an admin can confirm final purchase delivery.', ephemeral: true });
                        }
                        if (tx.status !== 'awaiting_buyer_confirmation') {
                            return interaction.reply({ content: '❌ Transaction is not in awaiting buyer confirmation status.', ephemeral: true });
                        }

                        // Update status
                        const updated = Database.updateTransactionStatus(txId, 'completed', interaction.user.id);
                        const layout = Embeds.buildTransactionMessage(updated);
                        
                        await interaction.message.edit({
                            embeds: layout.embeds,
                            components: layout.components
                        });

                        return interaction.reply({
                            content: `🎉 Order Completed! Buyer <@${tx.buyerId}> has confirmed purchase completion. Thank you for using Frosted Bot Build Services!`
                        });
                    }

                    // C. Deny / Cancel (Buyer, Worker, Admin)
                    if (action === 'deny') {
                        if (!isBuyer && !isWorker && !isAdmin) {
                            return interaction.reply({ content: '❌ Only the buyer, worker, or an admin can cancel/dispute this transaction.', ephemeral: true });
                        }
                        if (tx.status !== 'awaiting_payment' && tx.status !== 'awaiting_buyer_confirmation') {
                            return interaction.reply({ content: '❌ This transaction has already been completed or cancelled.', ephemeral: true });
                        }

                        // Update status
                        const updated = Database.updateTransactionStatus(txId, 'denied', interaction.user.id);
                        const layout = Embeds.buildTransactionMessage(updated);
                        
                        await interaction.message.edit({
                            embeds: layout.embeds,
                            components: layout.components
                        });

                        return interaction.reply({
                            content: `🔴 Transaction **${txId}** has been cancelled / denied by <@${interaction.user.id}>.`
                        });
                    }

                    // D. Add Note Button
                    if (action === 'add' && subAction === 'note') {
                        // Check access: Buyer, Worker, or Admins only
                        if (!isBuyer && !isWorker && !isAdmin) {
                            return interaction.reply({ content: '❌ You do not have permission to add notes to this transaction.', ephemeral: true });
                        }

                        const modal = new ModalBuilder()
                            .setCustomId(`tx_note_modal_${txId}`)
                            .setTitle(`Add Note - ${txId}`);

                        const noteInput = new TextInputBuilder()
                            .setCustomId('note_text')
                            .setLabel('Note Text')
                            .setStyle(TextInputStyle.Paragraph)
                            .setPlaceholder('Enter progress details, coordinates, or other notes...')
                            .setRequired(true)
                            .setMaxLength(500); // cap note size to prevent embed break

                        modal.addComponents(new ActionRowBuilder().addComponents(noteInput));
                        return interaction.showModal(modal);
                    }
                }
            }

            // 3. Modal Submissions Handling
            if (interaction.isModalSubmit()) {
                const customId = interaction.customId;

                // Note submit handler
                if (customId.startsWith('tx_note_modal_')) {
                    const txId = customId.replace('tx_note_modal_', '');
                    const noteText = interaction.fields.getTextInputValue('note_text');

                    const tx = Database.getTransaction(txId);
                    if (!tx) {
                        return interaction.reply({ content: '❌ Transaction record not found.', ephemeral: true });
                    }

                    // Re-verify permission on modal submission
                    const adminRole = process.env.ADMIN_ROLE_ID;
                    const isWorker = interaction.user.id === tx.workerId;
                    const isBuyer = interaction.user.id === tx.buyerId;
                    const isAdmin = (adminRole && interaction.member.roles.cache.has(adminRole)) || interaction.member.permissions.has(PermissionFlagsBits.Administrator);

                    if (!isBuyer && !isWorker && !isAdmin) {
                        return interaction.reply({ content: '❌ You do not have permission to add notes to this transaction.', ephemeral: true });
                    }

                    // Mentions sanitization and capping to 500 characters
                    const sanitizeText = (text) => {
                        if (!text) return '';
                        return text
                            .replace(/@everyone/g, '@\u200beveryone')
                            .replace(/@here/g, '@\u200bhere')
                            .replace(/<@&[0-9]+>/g, '[role mention filtered]')
                            .substring(0, 500);
                    };
                    const cleanNote = sanitizeText(noteText);

                    // Add note and save
                    const updated = Database.addTransactionNote(txId, {
                        authorId: interaction.user.id,
                        text: cleanNote
                    });

                    // Edit main embed
                    const layout = Embeds.buildTransactionMessage(updated);
                    await interaction.message.edit({
                        embeds: layout.embeds,
                        components: layout.components
                    });

                    return interaction.reply({
                        content: '📝 Note successfully added to order logs!',
                        ephemeral: true
                    });
                }

                // Confirm payment modal submit
                if (customId.startsWith('tx_confirm_payment_modal_')) {
                    const txId = customId.replace('tx_confirm_payment_modal_', '');
                    const confirmAmountStr = interaction.fields.getTextInputValue('confirm_amount');

                    const tx = Database.getTransaction(txId);
                    if (!tx) {
                        return interaction.reply({ content: '❌ Transaction record not found.', ephemeral: true });
                    }

                    // Re-verify permission on modal submission
                    const adminRole = process.env.ADMIN_ROLE_ID;
                    const isWorker = interaction.user.id === tx.workerId;
                    const isAdmin = (adminRole && interaction.member.roles.cache.has(adminRole)) || interaction.member.permissions.has(PermissionFlagsBits.Administrator);

                    if (!isWorker && !isAdmin) {
                        return interaction.reply({ content: '❌ Only the assigned worker or an admin can confirm payment.', ephemeral: true });
                    }

                    if (tx.status !== 'awaiting_payment') {
                        return interaction.reply({ content: '❌ Transaction is not in awaiting payment status.', ephemeral: true });
                    }

                    const confirmAmount = parseInt(confirmAmountStr.trim());
                    if (isNaN(confirmAmount) || confirmAmount !== tx.price) {
                        return interaction.reply({
                            content: `❌ Payment confirmation failed! The entered amount (\`${confirmAmountStr}\`) does not match the transaction price (\`${tx.price}\`).`,
                            ephemeral: true
                        });
                    }

                    // Update status and log builder ID to audit log
                    const updated = Database.updateTransactionStatus(txId, 'awaiting_buyer_confirmation', interaction.user.id);
                    const layout = Embeds.buildTransactionMessage(updated);
                    
                    await interaction.message.edit({
                        embeds: layout.embeds,
                        components: layout.components
                    });

                    return interaction.reply({
                        content: `✅ Payment for **${txId}** verified and confirmed by <@${interaction.user.id}>! Waiting for buyer confirmation.`
                    });
                }
            }
        } catch (e) {
            console.error('Error handling interaction:', e);
            try {
                const response = { content: `❌ Error handling action: ${e.message}`, ephemeral: true };
                if (interaction.replied || interaction.deferred) {
                    await interaction.followUp(response);
                } else {
                    await interaction.reply(response);
                }
            } catch (ignore) {}
        }
    }
};
