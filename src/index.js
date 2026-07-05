require('dotenv').config();

// Startup sanity checks for environment variables
const requiredEnvVars = [
    'DISCORD_TOKEN',
    'CLIENT_ID',
    'GUILD_ID',
    'ADMIN_ROLE_ID',
    'BUILDER_ROLE_ID',
    'TICKET_CATEGORY_ID'
];

const missingEnvVars = requiredEnvVars.filter(varName => {
    const val = process.env[varName];
    return !val || val.trim() === '' || val.startsWith('YOUR_');
});

if (missingEnvVars.length > 0) {
    console.error('========================================================================');
    console.error('FATAL STARTUP ERROR: Missing or unconfigured environment variables:');
    missingEnvVars.forEach(varName => {
        console.error(`  - ${varName}`);
    });
    console.error('Please configure these in your local .env file before launching the bot.');
    console.error('========================================================================');
    process.exit(1);
}

const { Client, GatewayIntentBits, Collection } = require('discord.js');
const fs = require('fs');
const path = require('path');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.MessageContent
    ]
});

client.commands = new Collection();

// Ensure folders exist
const commandsDir = path.join(__dirname, 'commands');
const eventsDir = path.join(__dirname, 'events');

if (!fs.existsSync(commandsDir)) {
    fs.mkdirSync(commandsDir, { recursive: true });
}
if (!fs.existsSync(eventsDir)) {
    fs.mkdirSync(eventsDir, { recursive: true });
}

// Load Commands
const commandFiles = fs.readdirSync(commandsDir).filter(file => file.endsWith('.js'));
for (const file of commandFiles) {
    const filePath = path.join(commandsDir, file);
    const command = require(filePath);
    if ('data' in command && 'execute' in command) {
        client.commands.set(command.data.name, command);
    }
}

// Load Events
const eventFiles = fs.readdirSync(eventsDir).filter(file => file.endsWith('.js'));
for (const file of eventFiles) {
    const filePath = path.join(eventsDir, file);
    const event = require(filePath);
    if (event.once) {
        client.once(event.name, (...args) => event.execute(...args, client));
    } else {
        client.on(event.name, (...args) => event.execute(...args, client));
    }
}

const token = process.env.DISCORD_TOKEN;
if (!token || token === 'YOUR_BOT_TOKEN_HERE') {
    console.error('ERROR: No valid DISCORD_TOKEN found in your environment (.env file). Please configure your bot token.');
    process.exit(1);
}

client.login(token).catch(err => {
    console.error('Failed to log in the Discord bot:', err);
    process.exit(1);
});
