/**
 * CONFIGURATION: Google Apps Script Endpoint URL
 * 
 * This constant defines the publicly accessible HTTP endpoint where form submissions are sent.
 * The endpoint is deployed via Google Apps Script and handles data persistence to Google Sheets.
 * 
 * To configure for different environments:
 * 1. Create a Google Sheet and Google Apps Script deployment (see deployment guide)
 * 2. Replace the placeholder URL below with your Apps Script deployment URL
 * 3. The URL format is: https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/usercontent
 * 
 * Example configurations:
 * - Development: https://script.google.com/macros/s/DEV_DEPLOYMENT_ID/usercontent
 * - Staging:     https://script.google.com/macros/s/STAGING_DEPLOYMENT_ID/usercontent
 * - Production:  https://script.google.com/macros/s/PROD_DEPLOYMENT_ID/usercontent
 * 
 * Note: The same code can run in multiple environments by simply updating this constant,
 * without requiring any other code changes.
 */
export const APPS_SCRIPT_ENDPOINT_URL = 'https://script.google.com/macros/s/AKfycbzjxj06dc_9X9QSGHwfATC_NSTqUgFf3ievo5Ne7hpRHpL4sY1m-7do6BSRd2UXE-9WRA/exec';

// Toggle inquiry form visibility
export function toggleInquiryForm() {
    const form = document.getElementById('inquiry-form');
    const icon = document.getElementById('form-toggle-icon');
    form.classList.toggle('hidden');
    icon.textContent = form.classList.contains('hidden') ? '▼' : '▲';
}

// Submit user inquiry - POST to Google Apps Script
export function submitInquiry(event) {
    event.preventDefault(); // Prevent form from submitting normally
    
    const name = document.getElementById('user-name').value.trim();
    const email = document.getElementById('user-email').value.trim();
    const phone = document.getElementById('user-phone').value.trim();
    const stream = document.getElementById('user-stream').value.trim();
    const message = document.getElementById('user-message').value.trim();

    // Validation
    if (!name || !email || !phone) {
        showToast('❌ Please fill in Name, Email, and Phone', 'error');
        return;
    }

    if (!isValidEmail(email)) {
        showToast('❌ Please enter a valid email address', 'error');
        return;
    }

    if (!isValidPhone(phone)) {
        showToast('❌ Please enter a valid 10-digit phone number', 'error');
        return;
    }

    // Construct JSON payload (server will add timestamp)
    const payload = {
        name,
        email,
        phone,
        stream: stream || '',
        message: message || ''
    };

    // Make POST request to Apps Script endpoint
    makePostRequest(payload);
}

// Make POST request to Google Apps Script endpoint
// Uses mode:'no-cors' + text/plain to avoid CORS preflight issues with Apps Script.
// The response is opaque (status 0) so we treat a resolved fetch as success.
export function makePostRequest(payload) {
    fetch(APPS_SCRIPT_ENDPOINT_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: {
            'Content-Type': 'text/plain;charset=utf-8'
        },
        body: JSON.stringify(payload)
    })
    .then(() => {
        // Opaque response - fetch resolved means request was sent successfully
        handleSuccess();
    })
    .catch(error => {
        console.error('Network error:', error);
        handleError();
    });
}


// Handle successful form submission
export function handleSuccess() {
    clearInquiryForm();
    closeInquiryForm();
    showToast('✅ Thank you! We will contact you shortly.', 'success');
}

// Close the inquiry form (hide it and reset toggle icon)
export function closeInquiryForm() {
    const form = document.getElementById('inquiry-form');
    const icon = document.getElementById('form-toggle-icon');
    if (!form.classList.contains('hidden')) {
        form.classList.add('hidden');
    }
    if (icon) {
        icon.textContent = '▼';
    }
}

// Handle failed form submission
export function handleError() {
    showToast('❌ Submission failed. Please try again or contact support.', 'error');
    // Form fields and visibility are preserved (not cleared, not toggled)
}

// Clear form after submission
export function clearInquiryForm() {
    document.getElementById('user-name').value = '';
    document.getElementById('user-email').value = '';
    document.getElementById('user-phone').value = '';
    document.getElementById('user-stream').value = '';
    document.getElementById('user-message').value = '';
}

// Unified toast notification function
export function showToast(message, type = 'success') {
    const bgColor = type === 'success' ? 'bg-emerald-600' : 'bg-red-600';
    const toastDiv = document.createElement('div');
    toastDiv.className = `fixed top-4 right-4 ${bgColor} text-white px-6 py-3 rounded-lg shadow-lg z-50 animate-fade-up`;
    toastDiv.textContent = message;
    document.body.appendChild(toastDiv);
    
    setTimeout(() => {
        toastDiv.remove();
    }, 3000);
}

// Validation functions
export function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

export function isValidPhone(phone) {
    // Require exactly 10 consecutive digits - no spaces or other characters
    const phoneRegex = /^\d{10}$/;
    return phoneRegex.test(phone);
}
