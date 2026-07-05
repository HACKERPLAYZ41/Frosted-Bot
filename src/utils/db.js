const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', '..', 'database.json');

function readDb() {
    try {
        if (!fs.existsSync(DB_PATH)) {
            const initialData = { tickets: {}, transactions: {} };
            fs.writeFileSync(DB_PATH, JSON.stringify(initialData, null, 2));
            return initialData;
        }
        const raw = fs.readFileSync(DB_PATH, 'utf8');
        return JSON.parse(raw);
    } catch (e) {
        console.error('Error reading database file:', e);
        return { tickets: {}, transactions: {} };
    }
}

function writeDb(data) {
    try {
        fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
        return true;
    } catch (e) {
        console.error('Error writing database file:', e);
        return false;
    }
}

const Database = {
    // Ticket operations
    createTicket(channelId, buyerId) {
        const db = readDb();
        db.tickets[channelId] = {
            channelId,
            buyerId,
            claimedBy: null,
            status: 'open',
            auditLog: [{
                timestamp: Date.now(),
                actorId: buyerId,
                action: 'CREATED'
            }],
            createdAt: Date.now()
        };
        writeDb(db);
        return db.tickets[channelId];
    },

    getTicket(channelId) {
        const db = readDb();
        return db.tickets[channelId] || null;
    },

    hasOpenTicket(buyerId) {
        const db = readDb();
        return Object.values(db.tickets).some(t => t.buyerId === buyerId && t.status === 'open');
    },

    claimTicket(channelId, builderId) {
        const db = readDb();
        if (db.tickets[channelId]) {
            db.tickets[channelId].claimedBy = builderId;
            db.tickets[channelId].status = 'claimed';
            
            if (!db.tickets[channelId].auditLog) {
                db.tickets[channelId].auditLog = [];
            }
            db.tickets[channelId].auditLog.push({
                timestamp: Date.now(),
                actorId: builderId,
                action: 'CLAIMED'
            });

            writeDb(db);
            return db.tickets[channelId];
        }
        return null;
    },

    // Transaction operations
    createTransaction({ channelId, description, price, buyerId, buyerMc, recipientMc, workerId, createdById }) {
        const db = readDb();
        const nextId = this.getNextTransactionId();
        
        db.transactions[nextId] = {
            transactionId: nextId,
            channelId,
            description,
            price,
            buyerId,
            buyerMc,
            recipientMc,
            workerId,
            createdById,
            status: 'awaiting_payment',
            notes: [],
            auditLog: [{
                timestamp: Date.now(),
                actorId: createdById,
                action: 'CREATED'
            }],
            createdAt: Date.now()
        };
        writeDb(db);
        return db.transactions[nextId];
    },

    getTransaction(transactionId) {
        const db = readDb();
        return db.transactions[transactionId] || null;
    },

    getTransactionByChannel(channelId) {
        const db = readDb();
        const tx = Object.values(db.transactions).find(t => t.channelId === channelId);
        return tx || null;
    },

    updateTransactionStatus(transactionId, status, actorId = 'system') {
        const db = readDb();
        if (db.transactions[transactionId]) {
            db.transactions[transactionId].status = status;
            
            if (!db.transactions[transactionId].auditLog) {
                db.transactions[transactionId].auditLog = [];
            }
            db.transactions[transactionId].auditLog.push({
                timestamp: Date.now(),
                actorId,
                action: status.toUpperCase()
            });

            writeDb(db);
            return db.transactions[transactionId];
        }
        return null;
    },

    addTransactionNote(transactionId, note) {
        const db = readDb();
        if (db.transactions[transactionId]) {
            db.transactions[transactionId].notes.push({
                timestamp: Date.now(),
                authorId: note.authorId,
                text: note.text
            });
            writeDb(db);
            return db.transactions[transactionId];
        }
        return null;
    },

    getNextTransactionId() {
        const db = readDb();
        const count = Object.keys(db.transactions).length;
        const number = 1001 + count;
        return `TX-${number}`;
    }
};

module.exports = Database;
