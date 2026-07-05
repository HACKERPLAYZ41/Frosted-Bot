const { SlashCommandBuilder } = require('discord.js');
const Database = require('../utils/db');
const Embeds = require('../utils/embeds');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('prepare')
        .setDescription('Prepares a build order summary invoice and triggers the payment instructions')
        .addStringOption(option => 
            option.setName('description')
                .setDescription('Brief details of the build project / scope')
                .setRequired(true))
        .addIntegerOption(option =>
            option.setName('price')
                .setDescription('Total cost of the build in Donut Coins')
                .setRequired(true)
                .setMinValue(1))
        .addUserOption(option =>
            option.setName('buyer')
                .setDescription('Select the buyer Discord user')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('buyer_mc')
                .setDescription('Minecraft username of the buyer')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('recipient_mc')
                .setDescription('Minecraft username to receive the payment')
                .setRequired(true))
        .addUserOption(option =>
            option.setName('worker')
                .setDescription('Assigned builder for this request (defaults to you)')
                .setRequired(false)),
    async execute(interaction) {
        try {
            const builderRole = process.env.BUILDER_ROLE_ID;
            const adminRole = process.env.ADMIN_ROLE_ID;
            
            const isBuilder = builderRole && interaction.member.roles.cache.has(builderRole);
            const isAdmin = (adminRole && interaction.member.roles.cache.has(adminRole)) || interaction.member.permissions.has('Administrator');

            if (!isBuilder && !isAdmin) {
                return interaction.reply({
                    content: '❌ You must be a **Builder** or **Admin** to prepare build orders.',
                    ephemeral: true
                });
            }

            // Check if current channel is a ticket in database
            const ticket = Database.getTicket(interaction.channelId);
            if (!ticket) {
                return interaction.reply({
                    content: '❌ This command can only be executed inside a registered ticket channel.',
                    ephemeral: true
                });
            }

            const description = interaction.options.getString('description');
            const price = interaction.options.getInteger('price');
            const buyer = interaction.options.getUser('buyer');
            const buyerMc = interaction.options.getString('buyer_mc');
            const recipientMc = interaction.options.getString('recipient_mc');
            const worker = interaction.options.getUser('worker') || interaction.user;

            // 1. Input Validation
            if (price <= 0) {
                return interaction.reply({
                    content: '❌ The price must be a positive number of Donut Coins.',
                    ephemeral: true
                });
            }
            if (description.length > 500) {
                return interaction.reply({
                    content: '❌ Description cannot exceed 500 characters to prevent overflow.',
                    ephemeral: true
                });
            }

            const mcUsernameRegex = /^[a-zA-Z0-9_]{3,16}$/;
            if (!mcUsernameRegex.test(buyerMc)) {
                return interaction.reply({
                    content: '❌ Invalid Buyer Minecraft username. Must be 3-16 characters and contain only alphanumeric characters and underscores.',
                    ephemeral: true
                });
            }
            if (!mcUsernameRegex.test(recipientMc)) {
                return interaction.reply({
                    content: '❌ Invalid Recipient Minecraft username. Must be 3-16 characters and contain only alphanumeric characters and underscores.',
                    ephemeral: true
                });
            }

            // 2. Mentions Sanitization
            const sanitizeText = (text) => {
                if (!text) return '';
                return text
                    .replace(/@everyone/g, '@\u200beveryone')
                    .replace(/@here/g, '@\u200bhere')
                    .replace(/<@&[0-9]+>/g, '[role mention filtered]');
            };
            const sanitizedDesc = sanitizeText(description);

            // Register transaction in JSON DB
            const tx = Database.createTransaction({
                channelId: interaction.channelId,
                description: sanitizedDesc,
                price,
                buyerId: buyer.id,
                buyerMc,
                recipientMc,
                workerId: worker.id,
                createdById: interaction.user.id
            });

            // Generate "Awaiting Payment" message layout
            const messageLayout = Embeds.buildTransactionMessage(tx);

            // Post transaction controls to ticket channel
            await interaction.channel.send({
                embeds: messageLayout.embeds,
                components: messageLayout.components
            });

            return interaction.reply({
                content: `✅ Transaction **${tx.transactionId}** prepared successfully!`,
                ephemeral: true
            });
        } catch (e) {
            console.error('Error in prepare command:', e);
            return interaction.reply({
                content: `❌ Fails to prepare order: ${e.message}`,
                ephemeral: true
            });
        }
    }
};
