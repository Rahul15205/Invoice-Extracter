const Groq = require('groq-sdk');
require('dotenv').config();

const fs = require('fs');
const path = require('path');

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY
});

function logRequest(filename, status) {
    const logEntry = {
        timestamp: new Date().toISOString(),
        file: filename,
        status: status
    };

    const logPath = path.join(__dirname, '../logs.json');

    // Read existing logs or init empty
    let logs = [];
    if (fs.existsSync(logPath)) {
        try {
            const data = fs.readFileSync(logPath);
            logs = JSON.parse(data);
        } catch (err) {
            console.error("Error reading logs:", err);
        }
    }

    logs.push(logEntry);

    try {
        fs.writeFileSync(logPath, JSON.stringify(logs, null, 2));
    } catch (err) {
        console.error("Error writing logs:", err);
    }
}

async function processInvoice(fileBuffer, mimeType) {
    const base64Image = fileBuffer.toString('base64');
    const dataUrl = `data:${mimeType};base64,${base64Image}`;

    const chatCompletion = await groq.chat.completions.create({
        "messages": [
            {
                "role": "user",
                "content": [
                    {
                        "type": "text",
                        "text": "Extract the invoice data from this image. Return ONLY valid JSON with the following structure: { \"invoiceNumber\": \"String\", \"date\": \"String\", \"vendorName\": \"String\", \"items\": [ { \"description\": \"String\", \"qty\": \"Number\", \"rate\": \"Number\", \"amount\": \"Number\" } ], \"totalAmount\": \"Number\" }. Do not include any markdown formatting like ```json."
                    },
                    {
                        "type": "image_url",
                        "image_url": {
                            "url": dataUrl
                        }
                    }
                ]
            }
        ],
        "model": "meta-llama/llama-4-scout-17b-16e-instruct",
        "temperature": 0,
        "max_tokens": 1024,
        "top_p": 1,
        "stream": false,
        "stop": null
    });

    return chatCompletion.choices[0].message.content;
}

exports.extractData = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        const extractedDataString = await processInvoice(req.file.buffer, req.file.mimetype);

        let jsonData;
        try {
            jsonData = JSON.parse(extractedDataString);
        } catch (e) {
            const cleanStr = extractedDataString.replace(/```json/g, '').replace(/```/g, '').trim();
            jsonData = JSON.parse(cleanStr);
        }

        res.json(jsonData);
        logRequest(req.file.originalname, 'Success');

    } catch (error) {
        if (req.file) logRequest(req.file.originalname, 'Failed');
        res.status(500).json({ error: 'Failed to process invoice', details: error.message });
    }
};
