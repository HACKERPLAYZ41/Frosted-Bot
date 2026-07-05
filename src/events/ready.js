const { REST, Routes, ActivityType } = require('discord.js');

module.exports = {
    name: 'ready',
    once: true,
    async execute(client) {
        console.log(`Ready! Logged in as ${client.user.tag}`);

        // Set Bot Discord presence / activity
        try {
            client.user.setPresence({
                activities: [{ name: 'Frosted Bot', type: ActivityType.Watching }],
                status: 'online'
            });
            console.log('Bot presence set to Watching Frosted Bot');
        } catch (presenceError) {
            console.error('Failed to set bot presence:', presenceError);
        }

        const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
        
        try {
            const guildId = process.env.GUILD_ID;
            const clientId = process.env.CLIENT_ID || client.user.id;

            if (!guildId || guildId === 'YOUR_DISCORD_GUILD_ID_HERE' || guildId.trim() === '') {
                console.warn('WARNING: No valid GUILD_ID provided in your environment (.env file). Skipping slash command registration.');
                return;
            }
            if (!clientId || clientId === 'YOUR_APPLICATION_CLIENT_ID_HERE' || clientId.trim() === '') {
                console.warn('WARNING: No valid CLIENT_ID provided in your environment. Slash command registration might fail.');
            }

            console.log(`Started registering ${client.commands.size} application (/) commands...`);

            const commandData = client.commands.map(cmd => cmd.data.toJSON());

            await rest.put(
                Routes.applicationGuildCommands(clientId, guildId),
                { body: commandData }
            );

            console.log(`Successfully registered commands for guild: ${guildId}`);
        } catch (error) {
            console.error('Failed to register slash commands dynamically:', error);
        }
    }
};
