const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

const COLORS = {
    BLUE: 0x3498DB,
    AMBER: 0xF39C12,
    ORANGE: 0xE67E22,
    GREEN: 0x2ECC71,
    RED: 0xE74C3C,
    PURPLE: 0x9B59B6
};

const Embeds = {
    // Ticket Panel (Setup)
    buildTicketPanel() {
        const embed = new EmbedBuilder()
            .setTitle('🍩 Frosted Bot — Build Services')
            .setDescription('Need custom builds, farms, or redstone setups on DonutSMP?\nCreate a ticket below to get connected with our professional building team!')
            .setColor(COLORS.BLUE)
            .addFields(
                { name: '📋 Process', value: '1. Open a ticket\n2. Discuss your requirements & pricing\n3. Builder claims your build\n4. Pay and track progress directly here!' }
            )
            .setFooter({ text: 'Frosted Bot' });

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('ticket_create')
                .setLabel('Create Ticket')
                .setEmoji('🎫')
                .setStyle(ButtonStyle.Primary)
        );

        return { embeds: [embed], components: [row] };
    },

    // Welcome message in created channel
    buildTicketWelcome(buyer) {
        const embed = new EmbedBuilder()
            .setTitle('🎫 Ticket Opened')
            .setDescription(`Welcome ${buyer}! An admin or builder will be with you shortly.\n\nBuilders can click **Claim** below to claim this request.`)
            .setColor(COLORS.PURPLE)
            .setFooter({ text: 'Waiting for team claim...' });

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('ticket_claim')
                .setLabel('Claim Ticket')
                .setEmoji('🛠️')
                .setStyle(ButtonStyle.Success)
        );

        return { embeds: [embed], components: [row] };
    },

    // Dynamic embed builder based on transaction status
    buildTransactionMessage(tx) {
        const receiver = tx.recipientMc;
        const embed = new EmbedBuilder()
            .setTitle(this.getStatusTitle(tx.status))
            .setColor(this.getStatusColor(tx.status))
            .setDescription(tx.description)
            .addFields(
                { name: '💵 Price', value: `\`${tx.price.toLocaleString()} Donut Coins\``, inline: true },
                { name: '👤 Buyer', value: `<@${tx.buyerId}>`, inline: true },
                { name: '🎮 Buyer MC', value: `\`${tx.buyerMc}\``, inline: true },
                { name: '👑 Recipient MC', value: `\`${receiver}\``, inline: true },
                { name: '🛠️ Worker', value: `<@${tx.workerId}>`, inline: true },
                { name: '📋 Created By', value: `<@${tx.createdById}>`, inline: true },
                { name: '🔑 Transaction ID', value: `\`${tx.transactionId}\``, inline: true }
            );

        // Add payment instructions if waiting for payment
        if (tx.status === 'awaiting_payment') {
            embed.addFields({
                name: '🍩 In-Game Payment Instructions',
                value: `To pay for this service, run the following command in-game on DonutSMP:\n\`\`\`/pay ${receiver} ${tx.price}\`\`\`\n*Ensure you type the command exactly as shown above.*`
            });
        }

        // Add notes field if any exist
        if (tx.notes && tx.notes.length > 0) {
            const notesText = tx.notes.map(note => {
                const date = new Date(note.timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
                return `• **[${date}]** <@${note.authorId}>: ${note.text}`;
            }).join('\n');
            embed.addFields({ name: '📝 Order Notes', value: notesText });
        }

        embed.setTimestamp(tx.createdAt);

        // Build active button rows based on status
        const rows = [];
        const buttonRow = new ActionRowBuilder();

        if (tx.status === 'awaiting_payment') {
            buttonRow.addComponents(
                new ButtonBuilder()
                    .setCustomId(`tx_confirm_payment_${tx.transactionId}`)
                    .setLabel('Confirm Payment Received')
                    .setStyle(ButtonStyle.Success)
                    .setEmoji('✅'),
                new ButtonBuilder()
                    .setCustomId(`tx_deny_${tx.transactionId}`)
                    .setLabel('Cancel Order')
                    .setStyle(ButtonStyle.Danger)
                    .setEmoji('❌'),
                new ButtonBuilder()
                    .setCustomId(`tx_add_note_${tx.transactionId}`)
                    .setLabel('Add Note')
                    .setStyle(ButtonStyle.Secondary)
                    .setEmoji('📝')
            );
            rows.push(buttonRow);
        } else if (tx.status === 'awaiting_buyer_confirmation') {
            buttonRow.addComponents(
                new ButtonBuilder()
                    .setCustomId(`tx_confirm_purchase_${tx.transactionId}`)
                    .setLabel('Confirm Purchase')
                    .setStyle(ButtonStyle.Success)
                    .setEmoji('🍩'),
                new ButtonBuilder()
                    .setCustomId(`tx_deny_${tx.transactionId}`)
                    .setLabel('Deny / Dispute')
                    .setStyle(ButtonStyle.Danger)
                    .setEmoji('⚠️'),
                new ButtonBuilder()
                    .setCustomId(`tx_add_note_${tx.transactionId}`)
                    .setLabel('Add Note')
                    .setStyle(ButtonStyle.Secondary)
                    .setEmoji('📝')
            );
            rows.push(buttonRow);
        } else {
            // Completed or Denied - only Note button allowed
            buttonRow.addComponents(
                new ButtonBuilder()
                    .setCustomId(`tx_add_note_${tx.transactionId}`)
                    .setLabel('Add Note')
                    .setStyle(ButtonStyle.Secondary)
                    .setEmoji('📝')
            );
            rows.push(buttonRow);
        }

        return { embeds: [embed], components: rows };
    },

    getStatusTitle(status) {
        switch (status) {
            case 'awaiting_payment':
                return '🟡 Order Summary: Awaiting Payment';
            case 'awaiting_buyer_confirmation':
                return '🟠 Payment Received: Awaiting Buyer Confirmation';
            case 'completed':
                return '🟢 Transaction Complete: Order Successful';
            case 'denied':
                return '🔴 Transaction Cancelled / Denied';
            default:
                return 'Transaction Details';
        }
    },

    getStatusColor(status) {
        switch (status) {
            case 'awaiting_payment':
                return COLORS.AMBER;
            case 'awaiting_buyer_confirmation':
                return COLORS.ORANGE;
            case 'completed':
                return COLORS.GREEN;
            case 'denied':
                return COLORS.RED;
            default:
                return COLORS.BLUE;
        }
    }
};

module.exports = Embeds;
