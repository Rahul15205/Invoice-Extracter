const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');
const fileNameDisplay = document.getElementById('fileName');
const extractBtn = document.getElementById('extractBtn');
const resultsSection = document.getElementById('resultsSection');
const downloadBtn = document.getElementById('downloadBtn');

let currentFile = null;
let currentExtractedData = null;

// File Handling
dropZone.addEventListener('click', () => fileInput.click());

dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.style.backgroundColor = '#eef6fc';
});

dropZone.addEventListener('dragleave', () => {
    dropZone.style.backgroundColor = '#fafafa';
});

dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.style.backgroundColor = '#fafafa';
    if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
});

fileInput.addEventListener('change', (e) => {
    if (e.target.files.length) handleFile(e.target.files[0]);
});

function handleFile(file) {
    currentFile = file;
    fileNameDisplay.textContent = file.name;
    fileNameDisplay.style.color = '#333';
    resultsSection.classList.add('hidden');
}

// Extraction Logic
extractBtn.addEventListener('click', async () => {
    if (!currentFile) return;

    setLoading(true);

    try {
        let fileToUpload = currentFile;

        // If PDF, render first page to image
        if (currentFile.type === 'application/pdf') {
            console.log("Converting PDF to Image...");
            fileToUpload = await convertPdfToImage(currentFile);
        }

        const formData = new FormData();
        formData.append('file', fileToUpload);

        const response = await fetch('/api/extract', {
            method: 'POST',
            body: formData
        });

        if (!response.ok) throw new Error('Extraction failed');

        const data = await response.json();
        currentExtractedData = data;
        renderResults(data);

    } catch (error) {
        console.error(error);
        alert('Error parsing invoice. Please try again.');
    } finally {
        setLoading(false);
    }
});

function setLoading(isLoading) {
    const btnText = extractBtn.querySelector('span');
    const spinner = extractBtn.querySelector('.loader');

    if (isLoading) {
        btnText.style.display = 'none';
        spinner.classList.remove('hidden');
        extractBtn.disabled = true;
    } else {
        btnText.style.display = 'block';
        spinner.classList.add('hidden');
        extractBtn.disabled = false;
    }
}

async function convertPdfToImage(pdfFile) {
    const arrayBuffer = await pdfFile.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const page = await pdf.getPage(1); // Get first page

    const scale = 2.0; // Higher scale for better OCR
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    canvas.height = viewport.height;
    canvas.width = viewport.width;

    await page.render({ canvasContext: context, viewport }).promise;

    return new Promise((resolve) => {
        canvas.toBlob((blob) => {
            // Create a new File object from the blob
            const imageFile = new File([blob], "converted_page.jpg", { type: "image/jpeg" });
            resolve(imageFile);
        }, 'image/jpeg', 0.95);
    });
}

function renderResults(data) {
    document.getElementById('resInvoiceNum').textContent = data.invoiceNumber || '-';
    document.getElementById('resDate').textContent = data.date || '-';
    document.getElementById('resVendor').textContent = data.vendorName || '-';
    document.getElementById('resTotal').textContent = data.totalAmount || '-';

    const tbody = document.getElementById('itemsBody');
    tbody.innerHTML = '';

    if (data.items && data.items.length) {
        data.items.forEach(item => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${item.description || ''}</td>
                <td>${item.qty || ''}</td>
                <td>${item.rate || ''}</td>
                <td>${item.amount || ''}</td>
            `;
            tbody.appendChild(tr);
        });
    }

    resultsSection.classList.remove('hidden');
    // Smooth scroll to results
    resultsSection.scrollIntoView({ behavior: 'smooth' });
}

// CSV Export
downloadBtn.addEventListener('click', () => {
    if (!currentExtractedData || !currentExtractedData.items) return;

    const items = currentExtractedData.items;
    const csvRows = [];

    // Headers
    csvRows.push(['Description', 'Quantity', 'Rate', 'Amount'].join(','));

    // Data
    items.forEach(item => {
        const row = [
            `"${item.description || ''}"`, // Quote description to handle commas
            item.qty || 0,
            item.rate || 0,
            item.amount || 0
        ];
        csvRows.push(row.join(','));
    });

    // Add Metadata at bottom
    csvRows.push([]);
    csvRows.push(['Invoice Number', `"${currentExtractedData.invoiceNumber || ''}"`].join(','));
    csvRows.push(['Vendor', `"${currentExtractedData.vendorName || ''}"`].join(','));
    csvRows.push(['Date', `"${currentExtractedData.date || ''}"`].join(','));
    csvRows.push(['Total Amount', currentExtractedData.totalAmount || 0].join(','));

    const csvContent = csvRows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');

    a.href = url;
    a.download = `invoice_${currentExtractedData.invoiceNumber || 'extracted'}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
});
