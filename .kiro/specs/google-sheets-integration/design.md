# Design Document: Google Sheets Integration

## 1. Architecture Overview

### High-Level Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                      Browser (Client)                        │
│                                                               │
│  ┌────────────────────────────────────────────────────────┐  │
│  │  index.html (Form UI)                                  │  │
│  │  - Collapsible form in hero section                    │  │
│  │  - 5 input fields (name, email, phone, stream, msg)   │  │
│  │  - Form toggle button                                 │  │
│  └────────────────────┬─────────────────────────────────┘  │
│                       │                                       │
│  ┌────────────────────┴─────────────────────────────────┐  │
│  │  user-data-handler.js (Form Logic)                   │  │
│  │  - Validation (email, phone)                         │  │
│  │  - Form submission handler                           │  │
│  │  - POST to Apps Script                               │  │
│  │  - Toast notifications (success/error)               │  │
│  └────────────────────┬─────────────────────────────────┘  │
│                       │                                       │
│                       │ HTTP POST (JSON)                     │
│                       │ Content-Type: application/json       │
│                       │ HTTPS                                │
│                       ▼                                       │
└─────────────────────────────────────────────────────────────┘
                        │
         ┌──────────────┴──────────────┐
         │                             │
         │ Google Apps Script          │ Static Hosting
         │ (Apps Script Endpoint)      │ (GitHub Pages/Netlify/Vercel)
         │                             │
         │ POST /doPost                │ Serves:
         │ ├─ Validate fields          │ - index.html
         │ ├─ Add server timestamp     │ - user-data-handler.js
         │ ├─ Append to Sheet          │ - CSS/JS/assets
         │ └─ Return {success: true}   │
         │                             │
         ▼                             │
   ┌──────────────┐                    │
   │ Google Sheet │                    │
   │ (Data Store) │                    │
   └──────────────┘                    │
                               Hosting │
                               ────────┘
```

### Component Responsibilities

| Component | Responsibility |
|-----------|-----------------|
| **index.html** | Renders form UI with 5 input fields, toggle button, submit button |
| **user-data-handler.js** | Validates input, constructs JSON payload, makes POST request, handles response, manages toasts |
| **Google Apps Script Endpoint** | Receives JSON POST, validates fields, appends to Google Sheet with server timestamp, returns JSON response |
| **Google Sheet** | Persists all form submissions with timestamps |
| **Static Hosting** | Serves frontend files (HTML/JS/CSS) over HTTPS |

---

## 2. Component Design

### 2.1 Frontend Form Component

#### Form Structure (index.html)

The inquiry form maintains its current HTML structure and IDs:

```html
<form id="inquiry-form" onsubmit="submitInquiry(event)" class="hidden ...">
  <input id="user-name" type="text" required placeholder="Student Name" ... />
  <input id="user-email" type="email" required placeholder="Email Address" ... />
  <input id="user-phone" type="tel" required placeholder="Mobile / WhatsApp No." ... />
  <select id="user-stream" ... >
    <option>Select Stream</option>
    <!-- stream options -->
  </select>
  <textarea id="user-message" placeholder="Any additional message..."></textarea>
  <button type="submit" class="...">Request Callback</button>
</form>

<button onclick="toggleInquiryForm()" class="...">
  Request Callback <span id="form-toggle-icon">▼</span>
</button>
```

#### Form UI/UX Preservation

- Collapsible form with toggle button (▼/▲ icons)
- Dark navy background (`bg-slate-900`)
- 5 input fields with emerald focus borders
- Same responsive grid layout (3 columns on desktop, stack on mobile)
- Submit button styled with emerald background and navy text

### 2.2 Form Submission Handler (user-data-handler.js)

#### Submission Flow

1. **User submits form** → `submitInquiry(event)` triggered
2. **Client-side validation** → Check required fields (name, email, phone)
   - Email format validation (regex)
   - Phone format validation (10 digits)
3. **Construct JSON payload** → Combine form data:
   ```javascript
   {
     "name": "John Doe",
     "email": "john@example.com",
     "phone": "9876543210",
     "stream": "Engineering" or empty string,
     "message": "Some message" or empty string
   }
   ```
4. **Make HTTPS POST request** to Apps Script endpoint:
   ```javascript
   fetch(APPS_SCRIPT_ENDPOINT_URL, {
     method: 'POST',
     headers: { 'Content-Type': 'application/json' },
     body: JSON.stringify(payload)
   })
   ```
5. **Handle response:**
   - **Success (200)** → Show success toast, clear form, close form, collapse it
   - **Error (400, 500, network)** → Show error toast, preserve form fields for retry

#### Key Functions

| Function | Purpose |
|----------|---------|
| `submitInquiry(event)` | Form submission handler; validates, posts to Apps Script |
| `validateFormData()` | Validates name, email, phone; returns errors if any |
| `isValidEmail(email)` | Regex validation for email format |
| `isValidPhone(phone)` | Regex validation for 10-digit phone |
| `constructPayload()` | Builds JSON object from form fields |
| `makePostRequest(payload)` | Executes fetch POST to Apps Script |
| `handleSuccess()` | Clear form, close form, show success toast |
| `handleError()` | Show error toast, preserve form for retry |
| `showToast(message, type)` | Display success/error toast (auto-dismiss 3s) |
| `clearForm()` | Empty all input fields |
| `toggleForm()` | Toggle form visibility (hidden class) |

#### Configuration

```javascript
// Apps Script endpoint - configurable for different environments
const APPS_SCRIPT_ENDPOINT_URL = 'https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/usercontent';
```

### 2.3 Google Apps Script Endpoint

#### Responsibility

- Accept JSON POST requests from frontend
- Validate required fields (name, email, phone)
- Append row to Google Sheet with:
  - Submitted fields (name, email, phone, stream, message)
  - Server-side timestamp (not client-side)
- Return JSON response

#### Request/Response Contract

**Request:**
```javascript
POST /doPost
Content-Type: application/json

{
  "name": "John Doe",
  "email": "john@example.com",
  "phone": "9876543210",
  "stream": "Engineering",
  "message": "Interested in admissions"
}
```

**Response (Success - 200):**
```json
{
  "success": true
}
```

**Response (Error - 400):**
```json
{
  "success": false,
  "error": "Missing required fields: name, email, phone"
}
```

**Response (Error - 500):**
```json
{
  "success": false,
  "error": "Failed to append to Google Sheet"
}
```

#### Implementation Template (Google Apps Script)

```javascript
function doPost(e) {
  try {
    // Parse JSON payload
    const data = JSON.parse(e.postData.contents);
    
    // Validate required fields
    if (!data.name || !data.email || !data.phone) {
      return ContentService.createTextOutput(
        JSON.stringify({ success: false, error: "Missing required fields" })
      ).setMimeType(ContentService.MimeType.JSON);
    }
    
    // Get spreadsheet and sheet
    const ss = SpreadsheetApp.openById('YOUR_SHEET_ID');
    const sheet = ss.getSheetByName('Submissions');
    
    // Add server-side timestamp
    const timestamp = new Date().toLocaleString('en-IN');
    
    // Append row
    sheet.appendRow([
      timestamp,
      data.name,
      data.email,
      data.phone,
      data.stream || '',
      data.message || ''
    ]);
    
    // Return success response
    return ContentService.createTextOutput(
      JSON.stringify({ success: true })
    ).setMimeType(ContentService.MimeType.JSON);
    
  } catch (error) {
    return ContentService.createTextOutput(
      JSON.stringify({ success: false, error: error.toString() })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}
```

### 2.4 Toast Notification Component

#### Success Toast
- **Message**: "✅ Thank you! We will contact you shortly."
- **Background**: Emerald green (`bg-emerald-600`)
- **Text**: White (`text-white`)
- **Position**: Top-right corner (`fixed top-4 right-4`)
- **Z-index**: High (`z-50`)
- **Animation**: Fade-up on appear
- **Duration**: 3 seconds auto-dismiss

#### Error Toast
- **Message**: "❌ Submission failed. Please try again or contact support."
- **Background**: Red (`bg-red-600`)
- **Text**: White (`text-white`)
- **Position**: Top-right corner (`fixed top-4 right-4`)
- **Z-index**: High (`z-50`)
- **Animation**: Fade-up on appear
- **Duration**: 3 seconds auto-dismiss

#### Implementation

```javascript
function showToast(message, type = 'success') {
  const bgColor = type === 'success' ? 'bg-emerald-600' : 'bg-red-600';
  const toastDiv = document.createElement('div');
  toastDiv.className = `fixed top-4 right-4 ${bgColor} text-white px-6 py-3 rounded-lg shadow-lg z-50 animate-fade-up`;
  toastDiv.textContent = message;
  document.body.appendChild(toastDiv);
  
  setTimeout(() => toastDiv.remove(), 3000);
}
```

### 2.5 Deployment Architecture

#### Static Hosting Options
- GitHub Pages
- Netlify
- Vercel
- Any static hosting service (AWS S3 + CloudFront, Azure Static Web Apps, etc.)

#### Files to Deploy
```
/index.html                 (Form UI)
/user-data-handler.js       (Form handler with Apps Script integration)
/css/styles.css            (If separate CSS file exists)
/assets/                   (Images, fonts, etc.)
```

#### Files to Remove
```
/api/                      (All PHP files)
/admin_dashboard.html
/admin_login.html
/online-admin-panel.html
/ADMIN_ACCESS_GUIDE.txt    (Admin documentation)
save_user_data.php
```

#### Environment Configuration

The Apps Script endpoint URL is configured as a JavaScript constant in `user-data-handler.js`:

```javascript
// Configuration - Set this to your Apps Script deployment URL
const APPS_SCRIPT_ENDPOINT_URL = 'https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/usercontent';
```

This allows easy configuration for different deployment environments without code changes.

---

## 3. Data Flow

### Submission Flow

```
User fills form
    ↓
User clicks "Request Callback"
    ↓
submitInquiry(event) triggered
    ↓
Validate: name, email (format), phone (10 digits)
    ├─ Invalid? → Show error toast → Done
    └─ Valid? → Continue
    ↓
Construct JSON payload
    ↓
POST to Apps Script endpoint (HTTPS)
    ├─ Request headers include: Content-Type: application/json
    └─ Request body is JSON
    ↓
Apps Script receives POST
    ├─ Validates fields again (server-side)
    ├─ Adds server timestamp
    ├─ Appends row to Google Sheet
    └─ Returns {success: true}
    ↓
Frontend receives 200 response
    ├─ Clear form fields
    ├─ Close form (add hidden class)
    ├─ Show success toast
    └─ Toast auto-dismisses after 3s
    ↓
Done
```

### Error Handling Flow

```
POST to Apps Script fails
    ├─ Network error
    ├─ 400 response (missing fields)
    ├─ 500 response (sheet unavailable)
    └─ Timeout
    ↓
Frontend catches error
    ├─ Show error toast ("❌ Submission failed...")
    ├─ Toast auto-dismisses after 3s
    ├─ Preserve form fields (DON'T clear)
    └─ Keep form open (don't toggle)
    ↓
User can retry with same data
```

---

## 4. Validation Strategy

### Client-Side Validation (Frontend)

Performed in `submitInquiry()` before POST:

| Field | Rule | Implementation |
|-------|------|-----------------|
| Name | Required, non-empty after trim | `if (!name \|\| !name.trim())` |
| Email | Required, valid format | Regex: `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` |
| Phone | Required, 10 digits | Regex: `/^\d{10}$/` (after removing non-digits) |
| Stream | Optional | No validation |
| Message | Optional | No validation |

### Server-Side Validation (Google Apps Script)

Performed in Apps Script before appending to sheet:

- Validate required fields (name, email, phone) are present
- Reject if any required field is empty
- Return 400 error with descriptive message if validation fails

### Security Considerations

1. **HTTPS Only**: All POST requests use HTTPS (enforced by Apps Script endpoint URL)
2. **POST Method**: Form data sent via POST body, not GET parameters (prevents URL exposure)
3. **Server-Side Timestamp**: Timestamp added by Apps Script, not trusted client timestamp
4. **Server-Side Validation**: Apps Script validates all fields before appending to sheet
5. **JSON Content-Type**: Proper Content-Type header prevents MIME-type confusion attacks

---

## 5. Removal of Legacy Components

### localStorage Elimination

**All references to localStorage removed:**
- ~~`saveToLocalStorage(userData)`~~ → Remove function
- ~~`getAllUsers()`~~ → Remove function
- ~~`window.addEventListener('load', ...)`~~ → Remove initialization
- No localStorage key `nicUserInquiries` accessed anywhere

### CSV Export Elimination

**Export functionality removed:**
- ~~`exportUsersToCSV()`~~ → Remove function (was for local testing)
- No download buttons or export references in UI

### PHP Backend Elimination

**Files removed from repository:**
- `/api/save-inquiry.php`
- `/api/send-email.php`
- `/api/download-all.php`
- `/api/save-to-excel.php`
- `/api/config.php`
- `/save_user_data.php`

### Admin Dashboard Elimination

**Files removed from repository:**
- `/admin_dashboard.html`
- `/admin_login.html`
- `/online-admin-panel.html`
- `/ADMIN_ACCESS_GUIDE.txt` (admin documentation)

---

## 6. Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Form Submission Requires Valid Email Format

*For any* form submission with an invalid email address (doesn't match regex `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`), the submission SHALL be rejected and an error toast SHALL be displayed instead of sending a POST request to the Apps Script endpoint.

**Validates: Requirements 3.1, 10.4**

### Property 2: Form Submission Requires 10-Digit Phone Number

*For any* form submission with a phone number that isn't exactly 10 digits (after removing non-digit characters), the submission SHALL be rejected and an error toast SHALL be displayed instead of sending a POST request to the Apps Script endpoint.

**Validates: Requirements 3.1, 10.4**

### Property 3: Form Submission Requires Non-Empty Name

*For any* form submission where the name field is empty or contains only whitespace, the submission SHALL be rejected and an error toast SHALL be displayed instead of sending a POST request to the Apps Script endpoint.

**Validates: Requirements 3.1, 10.4**

### Property 4: Valid Form Constructs Correct JSON Payload

*For any* form submission with valid name, email, phone, stream, and message fields, the JSON payload sent to the Apps Script endpoint SHALL contain exactly these five fields (name, email, phone, stream, message) with their corresponding values from the form.

**Validates: Requirements 2.2, 3.2**

### Property 5: Form Submission Uses HTTPS POST with JSON Content-Type

*For any* valid form submission, the HTTP request to the Apps Script endpoint SHALL use the POST method, include the `Content-Type: application/json` header, and use an HTTPS URL (not HTTP).

**Validates: Requirements 10.1, 10.2, 10.3**

### Property 6: Successful Submission Clears All Form Fields

*For any* form submission that receives a successful 200 response from the Apps Script endpoint, all five form input fields (name, email, phone, stream, message) SHALL be emptied immediately after the response is received.

**Validates: Requirements 3.4**

### Property 7: Successful Submission Closes Form

*For any* form submission that receives a successful 200 response from the Apps Script endpoint, the inquiry form container SHALL have the `hidden` class applied to it immediately after the response is received.

**Validates: Requirements 3.5, 8.6**

### Property 8: Successful Submission Displays Success Toast

*For any* form submission that receives a successful 200 response from the Apps Script endpoint, a toast notification containing the text "✅ Thank you! We will contact you shortly." SHALL be displayed in the top-right corner of the screen with an emerald background color.

**Validates: Requirements 4.1, 4.2, 4.3**

### Property 9: Success Toast Auto-Dismisses After 3 Seconds

*For any* successful form submission, the success toast notification SHALL be automatically removed from the DOM exactly 3 seconds after being created.

**Validates: Requirements 4.4, 4.5**

### Property 10: Failed Submission Displays Error Toast

*For any* form submission that receives a failed response (status 400, 500, or network error) from the Apps Script endpoint, a toast notification containing the text "❌ Submission failed. Please try again or contact support." SHALL be displayed in the top-right corner of the screen with a red background color.

**Validates: Requirements 5.1, 5.2, 5.3, 5.4**

### Property 11: Error Toast Auto-Dismisses After 3 Seconds

*For any* failed form submission, the error toast notification SHALL be automatically removed from the DOM exactly 3 seconds after being created.

**Validates: Requirements 5.5**

### Property 12: Failed Submission Preserves Form Fields

*For any* form submission that receives a failed response (status 400, 500, or network error) from the Apps Script endpoint, all form input fields SHALL retain their values and the form SHALL remain visible and open.

**Validates: Requirements 5.6**

### Property 13: Failed Submission Does Not Close Form

*For any* form submission that receives a failed response from the Apps Script endpoint, the inquiry form container SHALL NOT have the `hidden` class applied to it, and the form SHALL remain visible for the user to retry.

**Validates: Requirements 5.6**

### Property 14: Form Toggle Icon Updates on Collapse/Expand

*For any* form toggle action, when the form is in a collapsed (hidden) state, the toggle icon (element with id `form-toggle-icon`) SHALL display "▼", and when the form is in an expanded (visible) state, the icon SHALL display "▲".

**Validates: Requirements 8.2, 8.3**

### Property 15: Validation Rules Remain Unchanged from Legacy System

*For any* valid or invalid form input combination that was rejected (or accepted) by the original localStorage-based system, the new Google Sheets system SHALL reject (or accept) the same inputs with the same validation rules.

**Validates: Requirements 7.3**

### Property 16: No localStorage References Exist

*For any* page load or form submission, the frontend code SHALL not read from, write to, or reference the localStorage object, specifically the `nicUserInquiries` key that was used in the legacy system.

**Validates: Requirements 6.1, 6.2, 6.4**

### Property 17: Apps Script Endpoint URL Is Configurable

*For any* deployment environment, the Apps Script endpoint URL SHALL be configured as a single JavaScript constant (`APPS_SCRIPT_ENDPOINT_URL`) that can be changed without modifying any other code, allowing different deployment environments to use different endpoint URLs.

**Validates: Requirements 9.3**

### Property 18: All Form Input Fields Retain Correct HTML IDs and Classes

*For any* rendered inquiry form, the form elements SHALL have the following HTML IDs: `inquiry-form` (form), `user-name` (name input), `user-email` (email input), `user-phone` (phone input), `user-stream` (stream select), `user-message` (message textarea), `form-toggle-icon` (toggle icon).

**Validates: Requirements 7.1, 7.2**

### Property 19: Form Toggle Button Correctly Updates Toggle Icon

*For any* form toggle button click, the toggle icon SHALL alternate between "▼" and "▲", and the form's visibility state SHALL toggle between hidden and visible (toggling the `hidden` CSS class).

**Validates: Requirements 8.1, 8.2, 8.3**

### Property 20: Optional Fields Accept Empty Values

*For any* form submission where stream and message fields are empty (optional fields), the submission SHALL proceed if the three required fields (name, email, phone) are valid, and the JSON payload sent to Apps Script SHALL include empty strings for these optional fields (or omit them, depending on implementation).

**Validates: Requirements 2.2**

---

## 7. Testing Strategy

### Unit Tests

Unit tests verify specific examples and edge cases:

- Email validation with various formats (valid, invalid, edge cases)
- Phone validation with various formats (too short, too long, non-numeric, etc.)
- Form field clearing after successful submission
- Form closing after successful submission
- Toast creation and DOM removal
- JSON payload construction from form data
- Form toggle behavior and icon updates

### Property-Based Tests

Property-based tests verify universal properties across generated inputs:

- **Property 1-3**: Validation rejection for all invalid email/phone/name combinations
- **Property 4**: JSON payload correctness for all valid form input combinations
- **Property 5**: HTTPS POST with correct headers for all submissions
- **Property 6-7**: Form clearing and closing for all successful responses
- **Property 8-9**: Success toast display and auto-dismiss timing
- **Property 10-11**: Error toast display and auto-dismiss timing
- **Property 12-13**: Form field preservation on error for all error types
- **Property 14**: Icon toggle for all collapse/expand sequences
- **Property 15**: Validation rules consistency across all test inputs
- **Property 16**: localStorage non-usage for all page loads and submissions
- **Property 17**: Endpoint URL configurability for different URLs
- **Property 18-20**: Form element IDs, classes, optional field handling

### Integration Tests (Out of Scope for PBT)

Integration tests verify end-to-end behavior with the actual Google Apps Script endpoint:

- Actual POST request to real Apps Script endpoint
- Google Sheet receives and stores submitted data with server timestamp
- Response handling with real network conditions

---

## 8. Implementation Notes

### Existing Code to Preserve

- Form HTML structure and IDs (name, email, phone, stream, message fields)
- Form styling (dark navy background, emerald focus borders, responsive grid)
- Validation logic (email regex, phone regex, required field checking)
- Toast notification styling and animations
- Toggle icon logic (▼/▲)

### Code to Update

**user-data-handler.js:**
1. Remove `saveToLocalStorage()` function
2. Remove `getAllUsers()` function
3. Remove CSV export function `exportUsersToCSV()`
4. Remove localStorage initialization listener
5. Add `APPS_SCRIPT_ENDPOINT_URL` constant
6. Update `submitInquiry()` to POST to Apps Script instead of localStorage
7. Update error handling to preserve form fields on error
8. Keep toast notification logic (success and error)

**index.html:**
1. Remove references to any PHP endpoints
2. Remove admin dashboard links
3. Remove admin login links
4. Keep all form HTML unchanged
5. Keep all styling unchanged

### Deployment Checklist

- [ ] Remove `/api/` directory
- [ ] Remove `/admin_dashboard.html`, `/admin_login.html`, `/online-admin-panel.html`
- [ ] Remove `/save_user_data.php`
- [ ] Remove `/ADMIN_ACCESS_GUIDE.txt`
- [ ] Update `user-data-handler.js` with Apps Script endpoint URL
- [ ] Deploy to static hosting (GitHub Pages, Netlify, Vercel, etc.)
- [ ] Test form submission with mock/real Apps Script endpoint
- [ ] Verify success and error toast notifications
- [ ] Verify form closes after successful submission
- [ ] Verify form preserves fields after failed submission

