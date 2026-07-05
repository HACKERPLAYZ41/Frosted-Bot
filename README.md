# 🍩 Frosted Bot — DonutSMP Build Service Discord Bot

A Discord ticket, build claiming, note logging, and payment tracking bot designed for a DonutSMP-based Minecraft build-service business. Built with **discord.js v14**.

## Features

- **🎫 Ticket System**: Create private text channels for buyers to negotiate setups.
- **🛠️ Claim Locking**: Builders can claim tickets. Upon claiming, the general Builder role loses channel-view permissions for that specific ticket channel, leaving access locked strictly to the Buyer, Admins, and the claimed Builder. Other builders lose access to this ticket.
- **🟡 Slash Command `/prepare`**: Generates order summaries detailing price (Donut Coins), worker, description, buyer, recipient Minecraft username, and exact in-game pay commands.
- **✅ Multi-Stage Payments**: Manual "Confirm Payment Received" button triggers a verification modal for workers/admins before transitioning to "Awaiting Buyer Confirmation". The buyer completes the transaction by clicking "Confirm Purchase".
- **📝 Modal Notes System**: Add timestamped, builder-attributed project logs directly into the transaction embeds.
- **💾 JSON Persistence**: All tickets, notes, claims, and transactions are stored in a local data file that survives bot restarts.

---

## Folder Structure

```
frosted-bot/
├── src/
│   ├── commands/
│   │   ├── ticket.js        (Setup ticket creation panel)
│   │   └── prepare.js       (Create /prepare order summary)
│   ├── events/
│   │   ├── ready.js         (Startup & commands deployment)
│   │   └── interactionCreate.js (Handles buttons, commands, modals)
│   ├── utils/
│   │   ├── db.js            (JSON file-based database for persistence)
│   │   └── embeds.js        (Visual embed definitions for transactions)
│   └── index.js             (Bot entry point)
├── config/
│   └── config.example.json   (Example configuration structure)
├── .env.example             (Placeholder environment variables)
├── .gitignore               (Configured to ignore secrets, modules, database)
├── README.md                (Detailed setup instructions)
└── package.json
```

---

## Installation & Setup

### 1. Requirements
Ensure you have **Node.js v16.9.0 or higher** installed.

### 2. Install Dependencies
Navigate into the bot directory and run:
```bash
npm install
```

### 3. Setup Discord Application Credentials
1. Go to the [Discord Developer Portal](https://discord.com/developers/applications).
2. Create a new Application, navigate to the **Bot** tab, and generate a Bot Token.
3. Enable the following **Privileged Gateway Intents**:
   - `Guild Members Intent`
   - `Message Content Intent`
4. Copy the Application **Client ID** from the General Information page.

### 4. Configure Environment Variables
Copy `.env.example` to a new file named `.env`:
```bash
cp .env.example .env
```
Fill in the values in your `.env` file:
- `DISCORD_TOKEN`: Your bot application token.
- `CLIENT_ID`: Your bot application Client ID.
- `GUILD_ID`: Your Discord server ID (guild ID where the bot resides).
- `ADMIN_ROLE_ID`: Role ID of server Administrators/Management.
- `BUILDER_ROLE_ID`: Role ID given to members of your builder team.
- `TICKET_CATEGORY_ID`: Category ID under which ticket channels will be generated.

---

## Usage

### 🚀 Launching the Bot
Run the bot locally in development:
```bash
npm start
```
On startup, the bot will auto-register slash commands (`/ticket-setup`, `/prepare`) within your guild.

### 🎫 Setting Up the Ticket Panel
As an administrator:
1. Navigate to your ticket-setup channel.
2. Run `/ticket-setup`.
3. A panel embed will be sent with a **Create Ticket** button.

### 💰 Handling Payments on DonutSMP
DonutSMP does not have an official automated HTTP webhook for payments. As a result, the payment flow works as follows:
1. Builder runs `/prepare` with the buyer's details.
2. The bot sends a message instructing the buyer to run `/pay <RecipientUsername> <Amount>` in-game on DonutSMP.
3. Once the buyer pays in-game, they notify the builder. The builder/admin checks their in-game balance to verify receipt, then clicks the **Confirm Payment Received** button on the Discord message.
4. A **Payment Verification Modal** will pop up, asking the builder to confirm the exact transaction price. This protects against accidental confirmations and misclicks.
5. The buyer completes the transaction by clicking **Confirm Purchase** on the Discord message, marking it complete.
6. Notes can be added at any time during this process by clicking the **Add Note** button.

### 🛡️ Bot Invite Link & Discord Permissions
To invite the bot to your guild, generate an invite link with the following permissions selected:
- **Scope**: `bot` and `applications.commands`
- **Bot Permissions**:
  - `View Channels`
  - `Send Messages`
  - `Manage Channels` (necessary to dynamically hide/lock ticket view overwrites)
  - `Read Message History`
  - `Embed Links`
  - `Attach Files`
  - `Use Slash Commands`

Ensure that the bot's role is positioned **higher** in your server's role hierarchy than the general `Builder` role to allow the bot to manage channel permission overwrites successfully.
