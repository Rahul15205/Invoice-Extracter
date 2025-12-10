const express = require('express');
const router = express.Router();
const multer = require('multer');
const invoiceController = require('../controllers/invoiceController');

const upload = multer({ storage: multer.memoryStorage() });

router.post('/extract', upload.single('file'), invoiceController.extractData);

module.exports = router;
