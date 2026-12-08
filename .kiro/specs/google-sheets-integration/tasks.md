# Implementation Plan: Google Sheets Integration

## Overview

Convert the NIC College Portal from a localStorage-based system to a frontend-only architecture that sends form submissions directly to Google Sheets via Google Apps Script. This involves updating the form handler to POST JSON data to a configured endpoint, removing all PHP backend files, eliminating localStorage references, and deploying to static hosting. The form UI/UX and validation logic remain unchanged, but the data persistence mechanism shifts from client-side localStorage to server-side Google Sheets with enhanced security and reliability.

## Tasks

- [x] 1. Set up project configuration and remove backend files
  - Remove all PHP backend files from `/api/` directory (save-inquiry.php, send-email.php, download-all.php, save-to-excel.php, config.php)
  - Remove admin dashboard files (admin_dashboard.html, admin_login.html, online-admin-panel.html)
  - Remove admin access documentation (ADMIN_ACCESS_GUIDE.txt)
  - Remove legacy PHP save handler (save_user_data.php)
  - Verify only frontend files remain in repository
  - _Requirements: 1.1, 1.2, 1.3_

- [x] 2. Configure Apps Script endpoint constant in user-data-handler.js
  - Add `APPS_SCRIPT_ENDPOINT_URL` constant at the top of user-data-handler.js with placeholder value
  - Add inline documentation showing how to configure the URL for different environments
  - Ensure the constant can be easily updated without modifying other code
  - _Requirements: 2.1, 9.3_

- [x] 3. Update submitInquiry() to POST to Google Apps Script
  - Modify `submitInquiry(event)` to construct JSON payload (name, email, phone, stream, message)
  - Replace `saveToLocalStorage(userData)` call with `makePostRequest(payload)` call
  - Remove client-side timestamp from payload (server will add timestamp)
  - Use fetch API to make HTTPS POST request to `APPS_SCRIPT_ENDPOINT_URL`
  - Set Content-Type header to 'application/json'
  - Handle response and call appropriate success/error handler
  - _Requirements: 3.1, 3.2, 3.3, 10.1, 10.2, 10.3_

- [x] 4. Implement response handling for successful submissions
  - Implement `handleSuccess()` function to clear all form fields
  - Implement form closing after successful submission (toggle form visibility)
  - Update `submitInquiry()` to call `handleSuccess()` on 200 response from Apps Script
  - Verify form fields are emptied and form is closed
  - _Requirements: 3.4, 3.5, 8.6_

- [x] 5. Implement response handling for failed submissions
  - Implement `handleError()` function to display error toast
  - Preserve form fields (do NOT clear them) on error
  - Keep form visible and open on error (do NOT toggle)
  - Handle network errors, 400 responses, and 500 responses
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.6_

- [x] 6. Implement unifiedtoast notification function
  - Consolidate `showSuccessMessage()` and `showErrorMessage()` into single `showToast(message, type)` function
  - Support 'success' and 'error' type parameters
  - Apply correct background color (emerald for success, red for error)
  - Apply correct text content (success message: "✅ Thank you! We will contact you shortly.", error message: "❌ Submission failed. Please try again or contact support.")
  - Ensure 3-second auto-dismiss functionality
  - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 5.1, 5.2, 5.3, 5.4, 5.5_

- [x] 7. Remove localStorage and legacy export functionality
  - Remove `saveToLocalStorage(userData)` function completely
  - Remove `getAllUsers()` function completely
  - Remove `exportUsersToCSV()` function completely
  - Remove localStorage initialization listener (window.addEventListener('load', ...))
  - Remove any console logs related to localStorage user count
  - Verify no references to `nicUserInquiries` key exist anywhere in the file
  - _Requirements: 6.1, 6.2, 6.3, 6.4_

- [x] 8. Write property tests for form validation rules
  - **Property 1: Form Submission Requires Valid Email Format**
    - Test that invalid email formats are rejected (missing @, missing domain, etc.)
    - **Validates: Requirements 3.1, 10.4**
  - **Property 2: Form Submission Requires 10-Digit Phone Number**
    - Test that phone numbers with <10 or >10 digits are rejected
    - **Validates: Requirements 3.1, 10.4**
  - **Property 3: Form Submission Requires Non-Empty Name**
    - Test that empty or whitespace-only names are rejected
    - **Validates: Requirements 3.1, 10.4**
  - _Requirements: 3.1, 10.4_

- [x] 9. Write property tests for JSON payload construction
  - **Property 4: Valid Form Constructs Correct JSON Payload**
    - Test that valid form inputs produce correct JSON payload with all five fields
    - **Validates: Requirements 2.2, 3.2**
  - **Property 5: Form Submission Uses HTTPS POST with JSON Content-Type**
    - Mock fetch and verify POST method, HTTPS URL, and correct Content-Type header
    - **Validates: Requirements 10.1, 10.2, 10.3**
  - _Requirements: 2.2, 3.2, 10.1, 10.2, 10.3_

- [x] 10. Write property tests for successful submission behavior
  - **Property 6: Successful Submission Clears All Form Fields**
    - Test that form fields are emptied after 200 response
    - **Validates: Requirements 3.4**
  - **Property 7: Successful Submission Closes Form**
    - Test that form has `hidden` class after 200 response
    - **Validates: Requirements 3.5, 8.6**
  - **Property 8: Successful Submission Displays Success Toast**
    - Test that success toast appears with correct message and styling
    - **Validates: Requirements 4.1, 4.2, 4.3**
  - **Property 9: Success Toast Auto-Dismisses After 3 Seconds**
    - Test that success toast is removed from DOM after exactly 3 seconds
    - **Validates: Requirements 4.4, 4.5**
  - _Requirements: 3.4, 3.5, 8.6, 4.1, 4.2, 4.3, 4.4, 4.5_

- [x] 11. Write property tests for error handling behavior
  - **Property 10: Failed Submission Displays Error Toast**
    - Test that error toast appears with correct message and styling on 400/500 responses
    - **Validates: Requirements 5.1, 5.2, 5.3, 5.4**
  - **Property 11: Error Toast Auto-Dismisses After 3 Seconds**
    - Test that error toast is removed from DOM after exactly 3 seconds
    - **Validates: Requirements 5.5**
  - **Property 12: Failed Submission Preserves Form Fields**
    - Test that form fields retain values on error
    - **Validates: Requirements 5.6**
  - **Property 13: Failed Submission Does Not Close Form**
    - Test that form remains visible (no `hidden` class) on error
    - **Validates: Requirements 5.6**
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6_

- [x] 12. Write property tests for form UI state management
  - **Property 14: Form Toggle Icon Updates on Collapse/Expand**
    - Test that icon displays "▼" when form is hidden and "▲" when form is visible
    - **Validates: Requirements 8.2, 8.3**
  - **Property 19: Form Toggle Button Correctly Updates Toggle Icon**
    - Test that form toggle alternates visibility and icon state
    - **Validates: Requirements 8.1, 8.2, 8.3**
  - _Requirements: 8.1, 8.2, 8.3_

- [x] 13. Write property tests for localStorage elimination and form integrity
  - **Property 16: No localStorage References Exist**
    - Test that code does not read from, write to, or reference localStorage or `nicUserInquiries` key
    - **Validates: Requirements 6.1, 6.2, 6.4**
  - **Property 18: All Form Input Fields Retain Correct HTML IDs and Classes**
    - Test that form elements have correct IDs (inquiry-form, user-name, user-email, user-phone, user-stream, user-message, form-toggle-icon)
    - **Validates: Requirements 7.1, 7.2**
  - **Property 20: Optional Fields Accept Empty Values**
    - Test that form submission succeeds when stream and message are empty
    - **Validates: Requirements 2.2**
  - _Requirements: 6.1, 6.2, 6.4, 7.1, 7.2, 2.2_

- [x] 14. Write property tests for endpoint configurability and validation
  - **Property 17: Apps Script Endpoint URL Is Configurable**
    - Test that changing `APPS_SCRIPT_ENDPOINT_URL` constant changes where requests are sent
    - **Validates: Requirements 9.3**
  - **Property 15: Validation Rules Remain Unchanged from Legacy System**
    - Test that email/phone validation rules are identical to original implementation
    - **Validates: Requirements 7.3**
  - _Requirements: 9.3, 7.3_

- [x] 15. Update index.html to remove backend references
  - Remove any form action attributes pointing to PHP endpoints
  - Remove any hidden action field values referencing backend URLs
  - Remove any admin dashboard links or references
  - Verify form onsubmit handler still calls `submitInquiry(event)`
  - Verify no broken links or references to removed files
  - _Requirements: 1.2, 1.3_

- [x] 16. Checkpoint - Verify form submission flow
  - Create a test with mocked fetch to verify complete submission flow
  - Verify validation rejects invalid inputs
  - Verify valid form constructs correct JSON payload
  - Verify POST request is made with correct headers and URL
  - Verify success path clears form, closes form, shows success toast
  - Verify error path preserves form, keeps form open, shows error toast
  - Ensure all tests pass, ask the user if questions arise.

- [x] 17. Test deployment to static hosting
  - Verify that the updated code can be deployed to GitHub Pages, Netlify, or Vercel
  - Create deployment documentation showing configuration of `APPS_SCRIPT_ENDPOINT_URL` for each environment
  - Verify that no backend server or build process is required
  - Verify that static hosting serves HTML/JS/CSS correctly
  - _Requirements: 9.1, 9.2, 9.3_

- [x] 18. Final checkpoint - Ensure all tests pass
  - Ensure all property tests and integration tests pass
  - Ensure no localStorage references remain in code
  - Ensure all PHP backend files have been removed
  - Ensure form UI/UX is preserved
  - Ensure validation rules remain unchanged
  - Ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional property test sub-tasks and can be skipped for faster MVP
- The implementation language is JavaScript (from the design document)
- Form validation rules (email format, phone 10-digits) are preserved from the existing implementation
- The existing form UI structure, IDs, and styling remain completely unchanged
- All property tests use the correctness properties defined in the design document
- Each property test is mapped to specific requirements for traceability
- Checkpoint tasks (16 and 18) validate incremental progress and ensure correctness
- The Apps Script endpoint URL configuration allows easy switching between dev/staging/production environments

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1", "2"] },
    { "id": 1, "tasks": ["3", "7", "15"] },
    { "id": 2, "tasks": ["4", "5", "6"] },
    { "id": 3, "tasks": ["8", "9", "10", "11", "12", "13", "14"] },
    { "id": 4, "tasks": ["16"] },
    { "id": 5, "tasks": ["17"] },
    { "id": 6, "tasks": ["18"] }
  ]
}
```
