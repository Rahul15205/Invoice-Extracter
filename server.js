const express = require('express');
const cors = require('cors');
const invoiceRoutes = require('./routes/invoiceRoutes');
require('dotenv').config();

const app = express();

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.static('public'));

app.use('/api', invoiceRoutes);

app.get('/', (req, res) => {
    res.send('Invoice Extractor Backend is Running');
});

module.exports = app;

if (require.main === module) {
    const PORT = process.env.PORT || 3000;
    const server = app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
    server.on('error', (err) => {
        console.error('Server failed to start:', err);
    });
    setInterval(() => { }, 10000);
}
