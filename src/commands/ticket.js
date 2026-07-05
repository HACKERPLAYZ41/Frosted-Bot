const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const Embeds = require('../utils/embeds');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ticket-setup')
        .setDescription('Deploys the persistent build service ticket creation panel in the current channel')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
    async execute(interaction) {
        try {
            const panel = Embeds.buildTicketPanel();
            
            await interaction.channel.send({
                embeds: panel.embeds,
                components: panel.components
            });

            return interaction.reply({
                content: '✅ Ticket panel successfully deployed in this channel!',
                ephemeral: true
            });
        } catch (e) {
            console.error('Error deploying ticket panel:', e);
            return interaction.reply({
                content: `❌ An error occurred while setting up the ticket panel: ${e.message}`,
                ephemeral: true
            });
        }
    }
};
