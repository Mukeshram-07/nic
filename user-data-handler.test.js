import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fc from 'fast-check';

// Import functions from the handler
import {
  submitInquiry,
  toggleInquiryForm,
  makePostRequest,
  APPS_SCRIPT_ENDPOINT_URL,
  handleSuccess,
  handleError,
  clearInquiryForm,
  showToast,
  isValidEmail,
  isValidPhone,
} from './user-data-handler.js';

/**
 * Property-Based Tests for Google Sheets Integration
 * 
 * These tests verify that the form submission system maintains critical properties
 * across a wide range of input combinations (100+ iterations per property).
 */

// Setup mock DOM and fetch
beforeEach(() => {
  // Create form elements
  document.body.innerHTML = `
    <form id="inquiry-form" class="hidden">
      <input id="user-name" type="text" value="" />
      <input id="user-email" type="email" value="" />
      <input id="user-phone" type="tel" value="" />
      <select id="user-stream">
        <option value="">Select Stream</option>
        <option value="Engineering">Engineering</option>
      </select>
      <textarea id="user-message"></textarea>
      <button type="submit">Request Callback</button>
    </form>
    <button id="toggle-btn" onclick="toggleInquiryForm()">
      Request Callback <span id="form-toggle-icon">▼</span>
    </button>
  `;

  // Mock fetch
  global.fetch = vi.fn();
  
  // Mock console methods
  global.console = {
    log: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
  };
});

afterEach(() => {
  vi.clearAllMocks();
});

// Smart generators for validation property tests
const VALID_NAME = 'John Doe';
const VALID_EMAIL = 'test@example.com';
const VALID_PHONE = '9876543210';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\d{10}$/;

function fillValidForm() {
  document.getElementById('user-name').value = VALID_NAME;
  document.getElementById('user-email').value = VALID_EMAIL;
  document.getElementById('user-phone').value = VALID_PHONE;
  document.getElementById('user-stream').value = 'Engineering';
  document.getElementById('user-message').value = 'Hello';
}

function submitForm() {
  const event = new Event('submit');
  event.preventDefault = () => {};
  submitInquiry(event);
}

function findErrorToast() {
  return Array.from(document.querySelectorAll('div')).find(t =>
    t.classList.contains('bg-red-600') && t.textContent.includes('❌')
  );
}

// **Validates: Requirements 3.1, 10.4**
describe('Property 1: Form Submission Requires Valid Email Format', () => {
  it('should reject all invalid email formats and not send POST request', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate emails that do NOT match the valid email regex
        fc.oneof(
          fc.string({ minLength: 1, maxLength: 30 }).filter(s => !EMAIL_REGEX.test(s)),
          fc.constantFrom(
            'notanemail',        // missing @
            'missing@domain',    // missing TLD
            '@nodomain.com',     // missing local part
            'user@.com',         // empty domain label
            'double@@domain.com' // double @
          )
        ),
        async (invalidEmail) => {
          fillValidForm();
          document.getElementById('user-email').value = invalidEmail;

          global.fetch.mockClear();
          submitForm();

          // Assert: POST should not have been called for invalid email
          // (validation rejects it before fetch)
          expect(global.fetch).not.toHaveBeenCalled();

          // Assert: an error toast is displayed instead (Req 3.1, 10.4)
          const toast = findErrorToast();
          expect(toast).toBeTruthy();
          expect(toast.classList.contains('bg-red-600')).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// **Validates: Requirements 3.1, 10.4**
describe('Property 2: Form Submission Requires 10-Digit Phone Number', () => {
  it('should reject phone numbers with <10 or >10 digits and not send POST request', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate digit-only phone numbers whose digit count is not 10
        fc.oneof(
          fc.integer({ min: 0, max: 9 }).map(n => '123456789'.slice(0, n)),          // < 10 digits
          fc.integer({ min: 11, max: 18 }).map(n => '1234567890'.repeat(2).slice(0, n)) // > 10 digits
        ),
        async (invalidPhone) => {
          fillValidForm();
          document.getElementById('user-phone').value = invalidPhone;

          global.fetch.mockClear();
          submitForm();

          // Assert: POST should not have been called for invalid phone
          expect(global.fetch).not.toHaveBeenCalled();

          // Assert: an error toast is displayed instead (Req 3.1, 10.4)
          const toast = findErrorToast();
          expect(toast).toBeTruthy();
          expect(toast.classList.contains('bg-red-600')).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// **Validates: Requirements 3.1, 10.4**
describe('Property 3: Form Submission Requires Non-Empty Name', () => {
  it('should reject empty or whitespace-only names and not send POST request', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate empty or whitespace-only names
        fc.oneof(
          fc.constant(''),
          fc.stringOf(
            fc.constantFrom(' ', '\t', '\n', '\r', '\f', '\v'),
            { minLength: 1, maxLength: 20 }
          )
        ),
        async (invalidName) => {
          fillValidForm();
          document.getElementById('user-name').value = invalidName;

          global.fetch.mockClear();
          submitForm();

          // Assert: POST should not have been called for empty/whitespace name
          expect(global.fetch).not.toHaveBeenCalled();

          // Assert: an error toast is displayed instead (Req 3.1, 10.4)
          const toast = findErrorToast();
          expect(toast).toBeTruthy();
          expect(toast.classList.contains('bg-red-600')).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });
});

describe('Property 4: Valid Form Constructs Correct JSON Payload', () => {
  // Validates: Requirements 2.2, 3.2
  it('should construct JSON payload with all five fields for valid inputs', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
          email: fc.option(fc.constantFrom('test@example.com', 'user.name@domain.co.uk'), { nil: undefined }),
          phone: fc.option(fc.constant('9876543210'), { nil: undefined }),
          stream: fc.option(fc.constantFrom('', 'Engineering', 'Medical'), { nil: undefined }),
          message: fc.option(fc.string({ maxLength: 100 }), { nil: undefined }),
        }),
        async ({ name, email, phone, stream, message }) => {
          const validEmail = email ?? 'test@example.com';
          const validPhone = phone ?? '9876543210';
          const streamValue = stream ?? '';
          const messageValue = message ?? '';

          document.getElementById('user-name').value = name;
          document.getElementById('user-email').value = validEmail;
          document.getElementById('user-phone').value = validPhone;
          // stream is a <select>: only set if the option exists
          if (streamValue === '' || streamValue === 'Engineering') {
            document.getElementById('user-stream').value = streamValue;
          } else {
            const opt = document.createElement('option');
            opt.value = streamValue;
            document.getElementById('user-stream').appendChild(opt);
            document.getElementById('user-stream').value = streamValue;
          }
          document.getElementById('user-message').value = messageValue;

          // Fresh fetch mock per run; async body requires fc.asyncProperty
          global.fetch = vi.fn().mockResolvedValue({ ok: true, status: 200 });

          const event = new Event('submit');
          event.preventDefault = () => {};
          submitInquiry(event);

          // Let the microtask queue drain so makePostRequest's fetch runs
          await new Promise(resolve => setTimeout(resolve, 0));

          // Assert: fetch was called exactly once
          expect(global.fetch).toHaveBeenCalledTimes(1);
          const call = global.fetch.mock.calls[0];
          const payload = JSON.parse(call[1].body);

          // Assert: payload contains all five fields with trimmed values
          expect(payload).toHaveProperty('name', name.trim());
          expect(payload).toHaveProperty('email', validEmail);
          expect(payload).toHaveProperty('phone', validPhone);
          expect(payload).toHaveProperty('stream', streamValue);
          expect(payload).toHaveProperty('message', messageValue.trim());
          expect(Object.keys(payload).sort()).toEqual(['email', 'message', 'name', 'phone', 'stream']);
        }
      ),
      { numRuns: 50 }
    );
  });
});

describe('Property 5: Form Submission Uses HTTPS POST with JSON Content-Type', () => {
  // Validates: Requirements 10.1, 10.2, 10.3
  it('should use POST method, correct headers, and HTTPS URL for all valid submissions', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          name: fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
          stream: fc.option(fc.constantFrom('', 'Engineering'), { nil: undefined }),
          message: fc.option(fc.string({ maxLength: 100 }), { nil: undefined }),
        }),
        async ({ name, stream, message }) => {
          const streamValue = stream ?? '';
          const messageValue = message ?? '';

          document.getElementById('user-name').value = name;
          document.getElementById('user-email').value = 'test@example.com';
          document.getElementById('user-phone').value = '9876543210';
          document.getElementById('user-stream').value = streamValue;
          document.getElementById('user-message').value = messageValue;

          global.fetch = vi.fn().mockResolvedValue({ ok: true, status: 200 });

          const event = new Event('submit');
          event.preventDefault = () => {};
          submitInquiry(event);

          await new Promise(resolve => setTimeout(resolve, 0));

          expect(global.fetch).toHaveBeenCalledTimes(1);
          const call = global.fetch.mock.calls[0];
          const url = call[0];
          const options = call[1];

          // Assert: uses HTTPS
          expect(url).toMatch(/^https:\/\//);

          // Assert: uses POST method
          expect(options.method).toBe('POST');

          // Assert: includes JSON Content-Type header
          expect(options.headers['Content-Type']).toBe('application/json');

          // Assert: body is valid JSON
          expect(() => JSON.parse(options.body)).not.toThrow();
        }
      ),
      { numRuns: 50 }
    );
  });
});

describe('Property 6: Successful Submission Clears All Form Fields', () => {
  // **Validates: Requirements 3.4**
  it('should clear all form fields after receiving 200 response', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.tuple(
          fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
          fc.string({ minLength: 1, maxLength: 100 })
        ),
        async ([nameGen, messageGen]) => {
          document.getElementById('user-name').value = nameGen;
          document.getElementById('user-email').value = 'test@example.com';
          document.getElementById('user-phone').value = '9876543210';
          document.getElementById('user-stream').value = 'Engineering';
          document.getElementById('user-message').value = messageGen;

          global.fetch = vi.fn().mockResolvedValue({ ok: true, status: 200 });

          submitForm();

          // Wait for the async fetch chain to complete
          await new Promise(r => setTimeout(r, 50));

          // Assert: all form fields are cleared
          expect(document.getElementById('user-name').value).toBe('');
          expect(document.getElementById('user-email').value).toBe('');
          expect(document.getElementById('user-phone').value).toBe('');
          expect(document.getElementById('user-stream').value).toBe('');
          expect(document.getElementById('user-message').value).toBe('');
        }
      ),
      { numRuns: 50 }
    );
  });
});

describe('Property 7: Successful Submission Closes Form', () => {
  // **Validates: Requirements 3.5, 8.6**
  it('should add hidden class to form after receiving 200 response', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
        async (nameGen) => {
          document.getElementById('user-name').value = nameGen;
          document.getElementById('user-email').value = 'test@example.com';
          document.getElementById('user-phone').value = '9876543210';

          // Make sure form is visible before submission
          const form = document.getElementById('inquiry-form');
          form.classList.remove('hidden');

          global.fetch = vi.fn().mockResolvedValue({ ok: true, status: 200 });

          submitForm();

          // Wait for the async fetch chain to complete
          await new Promise(r => setTimeout(r, 50));

          // Assert: form has hidden class
          expect(form.classList.contains('hidden')).toBe(true);
          // Assert: toggle icon reset to ▼ (Req 8.6)
          const icon = document.getElementById('form-toggle-icon');
          expect(icon.textContent).toBe('▼');
        }
      ),
      { numRuns: 50 }
    );
  });
});

describe('Property 8: Successful Submission Displays Success Toast', () => {
  // **Validates: Requirements 4.1, 4.2, 4.3**
  it('should display success toast with correct message and styling', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
        async (nameGen) => {
          document.getElementById('user-name').value = nameGen;
          document.getElementById('user-email').value = 'test@example.com';
          document.getElementById('user-phone').value = '9876543210';

          global.fetch = vi.fn().mockResolvedValue({ ok: true, status: 200 });

          submitForm();

          // Wait for the async fetch chain to complete and toast to appear
          await new Promise(r => setTimeout(r, 50));

          // Assert: success toast exists in DOM
          const toasts = document.querySelectorAll('div');
          const successToast = Array.from(toasts).find(t =>
            t.textContent.includes('Thank you') && t.classList.contains('bg-emerald-600')
          );
          expect(successToast).toBeTruthy();
          expect(successToast.textContent).toContain('✅');
          expect(successToast.classList.contains('text-white')).toBe(true);
          expect(successToast.classList.contains('fixed')).toBe(true);
          expect(successToast.classList.contains('top-4')).toBe(true);
          expect(successToast.classList.contains('right-4')).toBe(true);
          // Clean up toast so it doesn't leak into subsequent runs
          successToast.remove();
        }
      ),
      { numRuns: 50 }
    );
  });
});

// **Validates: Requirements 4.4, 4.5**
describe('Property 9: Success Toast Auto-Dismisses After 3 Seconds', () => {
  it('should remove success toast from DOM exactly 3 seconds after creation', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 50 }),
        async (nameGen) => {
          const name = nameGen.trim() || 'John';
          document.getElementById('user-name').value = name;
          document.getElementById('user-email').value = 'test@example.com';
          document.getElementById('user-phone').value = '9876543210';

          global.fetch = vi.fn().mockResolvedValue({ ok: true, status: 200 });

          // Install fake timers BEFORE submission so the toast's 3s
          // setTimeout is registered on the fake clock
          vi.useFakeTimers();
          try {
            submitForm();

            // Flush the fetch/.then microtask chain so the toast appears
            for (let i = 0; i < 10; i++) {
              await Promise.resolve();
            }

            const toasts = Array.from(document.querySelectorAll('div'));
            const toast = toasts.find(t =>
              t.textContent.includes('Thank you') && t.classList.contains('bg-emerald-600')
            );
            expect(toast).toBeTruthy();

            // Just before 3s the toast is still in the DOM
            await vi.advanceTimersByTimeAsync(2999);
            expect(document.body.contains(toast)).toBe(true);

            // After 3s the toast is removed
            await vi.advanceTimersByTimeAsync(1);
            expect(document.body.contains(toast)).toBe(false);
          } finally {
            vi.useRealTimers();
          }
        }
      ),
      { numRuns: 20 }
    );
  });
});

// **Validates: Requirements 5.1, 5.2, 5.3, 5.4**
describe('Property 10: Failed Submission Displays Error Toast', () => {
  it('should display error toast on 400/500 responses', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.tuple(
          fc.oneof(fc.constant(400), fc.constant(500)),
          fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0)
        ),
        async ([statusCode, nameGen]) => {
          const name = nameGen.trim() || 'John';
          const email = 'test@example.com';
          const phone = '9876543210';

          document.getElementById('user-name').value = name;
          document.getElementById('user-email').value = email;
          document.getElementById('user-phone').value = phone;

          // Fresh fetch mock per run
          global.fetch = vi.fn().mockResolvedValue({ ok: false, status: statusCode });

          submitForm();

          // Wait for the async fetch chain to complete and toast to appear
          await new Promise(r => setTimeout(r, 50));

          // Assert: error toast exists in DOM with correct message and styling
          const toasts = document.querySelectorAll('div');
          const errorToast = Array.from(toasts).find(t =>
            t.textContent.includes('Submission failed') && t.classList.contains('bg-red-600')
          );
          expect(errorToast).toBeTruthy();
          expect(errorToast.textContent).toContain('❌');
          expect(errorToast.textContent).toContain('Please try again');
          expect(errorToast.classList.contains('text-white')).toBe(true);
          expect(errorToast.classList.contains('fixed')).toBe(true);
          expect(errorToast.classList.contains('top-4')).toBe(true);
          expect(errorToast.classList.contains('right-4')).toBe(true);
          // Clean up toast so it doesn't leak into subsequent runs
          errorToast.remove();
        }
      ),
      { numRuns: 50 }
    );
  });
});

// **Validates: Requirements 5.5**
describe('Property 11: Error Toast Auto-Dismisses After 3 Seconds', () => {
  it('should remove error toast from DOM exactly 3 seconds after creation', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
        async (nameGen) => {
          const name = nameGen.trim() || 'John';
          document.getElementById('user-name').value = name;
          document.getElementById('user-email').value = 'test@example.com';
          document.getElementById('user-phone').value = '9876543210';

          global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 500 });

          // Install fake timers BEFORE submission so the toast's 3s
          // setTimeout is registered on the fake clock
          vi.useFakeTimers();
          try {
            submitForm();

            // Flush the fetch/.then microtask chain so the toast appears
            for (let i = 0; i < 10; i++) {
              await Promise.resolve();
            }

            const toasts = Array.from(document.querySelectorAll('div'));
            const toast = toasts.find(t =>
              t.textContent.includes('Submission failed') && t.classList.contains('bg-red-600')
            );
            expect(toast).toBeTruthy();

            // Just before 3s the toast is still in the DOM
            await vi.advanceTimersByTimeAsync(2999);
            expect(document.body.contains(toast)).toBe(true);

            // After 3s the toast is removed
            await vi.advanceTimersByTimeAsync(1);
            expect(document.body.contains(toast)).toBe(false);
          } finally {
            vi.useRealTimers();
          }
        }
      ),
      { numRuns: 20 }
    );
  });
});

// **Validates: Requirements 5.6**
describe('Property 12: Failed Submission Preserves Form Fields', () => {
  it('should retain all form field values on error responses', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.tuple(
          fc.oneof(fc.constant(400), fc.constant(500)),
          fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
          fc.string({ minLength: 1, maxLength: 100 }),
          fc.option(fc.constantFrom('', 'Engineering'), { nil: undefined })
        ),
        async ([statusCode, nameGen, messageGen, streamOpt]) => {
          // Name with surrounding whitespace still trims to non-empty
          const name = nameGen.trim() + '  ';
          const email = 'test@example.com';
          const phone = '9876543210';
          const message = messageGen;
          const stream = streamOpt ?? 'Engineering';

          // Ensure the <select> has a matching option
          const streamSelect = document.getElementById('user-stream');
          if (!Array.from(streamSelect.options).some(o => o.value === stream)) {
            const opt = document.createElement('option');
            opt.value = stream;
            streamSelect.appendChild(opt);
          }

          document.getElementById('user-name').value = name;
          document.getElementById('user-email').value = email;
          document.getElementById('user-phone').value = phone;
          document.getElementById('user-stream').value = stream;
          document.getElementById('user-message').value = message;

          global.fetch = vi.fn().mockResolvedValue({ ok: false, status: statusCode });

          submitForm();

          // Wait for the async fetch chain to complete
          await new Promise(r => setTimeout(r, 50));

          // Assert: all form fields retain their values (trimmed as submitted)
          expect(document.getElementById('user-name').value).toBe(name);
          expect(document.getElementById('user-email').value).toBe(email);
          expect(document.getElementById('user-phone').value).toBe(phone);
          expect(document.getElementById('user-stream').value).toBe(stream);
          expect(document.getElementById('user-message').value).toBe(message);

          // Clean up any error toast so it doesn't leak into subsequent runs
          const toast = findErrorToast();
          if (toast) toast.remove();
        }
      ),
      { numRuns: 50 }
    );
  });
});

// **Validates: Requirements 5.6**
describe('Property 13: Failed Submission Does Not Close Form', () => {
  it('should not add hidden class to form on error', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.tuple(
          fc.oneof(fc.constant(400), fc.constant(500)),
          fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0)
        ),
        async ([statusCode, nameGen]) => {
          const name = nameGen.trim() || 'John';
          const email = 'test@example.com';
          const phone = '9876543210';

          document.getElementById('user-name').value = name;
          document.getElementById('user-email').value = email;
          document.getElementById('user-phone').value = phone;

          const form = document.getElementById('inquiry-form');
          form.classList.remove('hidden');
          // Icon reflects the visible form state before submission
          document.getElementById('form-toggle-icon').textContent = '▲';

          global.fetch = vi.fn().mockResolvedValue({ ok: false, status: statusCode });

          submitForm();

          // Wait for the async fetch chain to complete
          await new Promise(r => setTimeout(r, 50));

          // Assert: form does NOT have hidden class
          expect(form.classList.contains('hidden')).toBe(false);
          // Assert: toggle icon stays in the visible state
          expect(document.getElementById('form-toggle-icon').textContent).toBe('▲');

          // Clean up any error toast so it doesn't leak into subsequent runs
          const toast = findErrorToast();
          if (toast) toast.remove();
        }
      ),
      { numRuns: 50 }
    );
  });
});

describe('Property 14: Form Toggle Icon Updates on Collapse/Expand', () => {
  it('should display ▼ when hidden and ▲ when visible', () => {
    fc.assert(
      fc.property(
        fc.nat(10),
        (numToggles) => {
          const form = document.getElementById('inquiry-form');
          const icon = document.getElementById('form-toggle-icon');

          // Reset state
          form.classList.add('hidden');
          icon.textContent = '▼';

          // Toggle multiple times
          for (let i = 0; i < numToggles; i++) {
            toggleInquiryForm();
          }

          // Check final state
          if (form.classList.contains('hidden')) {
            expect(icon.textContent).toBe('▼');
          } else {
            expect(icon.textContent).toBe('▲');
          }
        }
      ),
      { numRuns: 50 }
    );
  });
});

describe('Property 16: No localStorage References Exist', () => {
  it('should not access localStorage for any page operations', () => {
    // Verify that localStorage is not accessed during form submission
    const localStorageSpy = vi.spyOn(Storage.prototype, 'getItem');
    const localStorageSetSpy = vi.spyOn(Storage.prototype, 'setItem');

    document.getElementById('user-name').value = 'John';
    document.getElementById('user-email').value = 'test@example.com';
    document.getElementById('user-phone').value = '9876543210';

    global.fetch.mockResolvedValue({ ok: true });
    const event = new Event('submit');
    event.preventDefault = () => {};
    submitInquiry(event);

    // localStorage should not be accessed
    expect(localStorageSpy).not.toHaveBeenCalled();
    expect(localStorageSetSpy).not.toHaveBeenCalled();

    localStorageSpy.mockRestore();
    localStorageSetSpy.mockRestore();
  });

  // **Validates: Requirements 6.1, 6.2, 6.4**
  it('should contain no localStorage or nicUserInquiries references in source code', async () => {
    const { readFileSync } = await import('node:fs');
    const { resolve } = await import('node:path');
    const { fileURLToPath } = await import('node:url');

    const dirname = resolve(fileURLToPath(import.meta.url), '..');
    const sourceFiles = ['user-data-handler.js', 'index.html'];

    for (const file of sourceFiles) {
      const source = readFileSync(resolve(dirname, file), 'utf8');
      // No reads from or writes to localStorage
      expect(source).not.toMatch(/localStorage\s*\./);
      expect(source).not.toMatch(/window\s*\.\s*localStorage/);
      // No reference to the legacy storage key
      expect(source).not.toContain('nicUserInquiries');
      // Legacy storage functions must be gone
      expect(source).not.toContain('saveToLocalStorage');
      expect(source).not.toContain('getAllUsers');
      expect(source).not.toContain('exportUsersToCSV');
    }
  });

  it('should not retain data in localStorage after a submission cycle', async () => {
    const name = 'John';
    const email = 'test@example.com';
    const phone = '9876543210';

    document.getElementById('user-name').value = name;
    document.getElementById('user-email').value = email;
    document.getElementById('user-phone').value = phone;

    global.fetch.mockResolvedValue({ ok: true });
    const event = new Event('submit');
    event.preventDefault = () => {};
    submitInquiry(event);

    await new Promise(r => setTimeout(r, 50));

    // The legacy key must not exist in storage
    expect(window.localStorage.getItem('nicUserInquiries')).toBeNull();
  });
});

describe('Property 18: All Form Input Fields Retain Correct HTML IDs and Classes', () => {
  it('should have correct IDs for all form elements', () => {
    expect(document.getElementById('inquiry-form')).toBeTruthy();
    expect(document.getElementById('user-name')).toBeTruthy();
    expect(document.getElementById('user-email')).toBeTruthy();
    expect(document.getElementById('user-phone')).toBeTruthy();
    expect(document.getElementById('user-stream')).toBeTruthy();
    expect(document.getElementById('user-message')).toBeTruthy();
    expect(document.getElementById('form-toggle-icon')).toBeTruthy();
  });

  // **Validates: Requirements 7.1, 7.2**
  it('should retain correct element tags and required attributes in index.html', async () => {
    const { readFileSync } = await import('node:fs');
    const { resolve } = await import('node:path');
    const { fileURLToPath } = await import('node:url');

    const dirname = resolve(fileURLToPath(import.meta.url), '..');
    const html = readFileSync(resolve(dirname, 'index.html'), 'utf8');

    // Correct element types for each ID
    expect(html).toMatch(/<form[^>]*id="inquiry-form"/);
    expect(html).toMatch(/<input[^>]*id="user-name"/);
    expect(html).toMatch(/<input[^>]*id="user-email"/);
    expect(html).toMatch(/<input[^>]*id="user-phone"/);
    expect(html).toMatch(/<select[^>]*id="user-stream"/);
    expect(html).toMatch(/<textarea[^>]*id="user-message"/);
    expect(html).toMatch(/<span[^>]*id="form-toggle-icon"/);

    // Form submit handler still calls submitInquiry
    expect(html).toMatch(/onsubmit="submitInquiry\(event\)"/);
    // Toggle button still calls toggleInquiryForm
    expect(html).toMatch(/toggleInquiryForm\(\)/);
  });
});

describe('Property 20: Optional Fields Accept Empty Values', () => {
  it('should allow submission with empty stream and message fields', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 50 }),
        async (nameGen) => {
          const name = nameGen.trim() || 'John';
          const email = 'test@example.com';
          const phone = '9876543210';
          const stream = ''; // empty - optional
          const message = ''; // empty - optional

          document.getElementById('user-name').value = name;
          document.getElementById('user-email').value = email;
          document.getElementById('user-phone').value = phone;
          document.getElementById('user-stream').value = stream;
          document.getElementById('user-message').value = message;

          global.fetch.mockResolvedValue({ ok: true, status: 200 });

          const event = new Event('submit');
          event.preventDefault = () => {};
          submitInquiry(event);

          // Let the async fetch chain resolve
          await new Promise(r => setTimeout(r, 50));

          // Assert: fetch should be called even with empty optional fields
          expect(global.fetch).toHaveBeenCalled();
          const call = global.fetch.mock.calls[0];
          const payload = JSON.parse(call[1].body);

          expect(payload.stream).toBe('');
          expect(payload.message).toBe('');

          // Assert: submission fully succeeds (no error toast, success toast shown)
          const errorToast = Array.from(document.querySelectorAll('div')).find(t =>
            t.classList.contains('bg-red-600')
          );
          expect(errorToast).toBeUndefined();

          const successToast = Array.from(document.querySelectorAll('div')).find(t =>
            t.textContent.includes('Thank you') && t.classList.contains('bg-emerald-600')
          );
          expect(successToast).toBeTruthy();

          // Clean up toast so it doesn't leak into subsequent runs
          successToast.remove();
        }
      ),
      { numRuns: 50 }
    );
  });
});

describe('Property 17: Apps Script Endpoint URL Is Configurable', () => {
  it('should use configurable APPS_SCRIPT_ENDPOINT_URL for all requests', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 50 }),
        (nameGen) => {
          const name = nameGen.trim() || 'John';
          const email = 'test@example.com';
          const phone = '9876543210';

          document.getElementById('user-name').value = name;
          document.getElementById('user-email').value = email;
          document.getElementById('user-phone').value = phone;

          global.fetch.mockResolvedValue({ ok: true });

          const event = new Event('submit');
          event.preventDefault = () => {};
          submitInquiry(event);

          // Assert: fetch uses the configured endpoint URL
          expect(global.fetch).toHaveBeenCalled();
          const call = global.fetch.mock.calls[0];
          const url = call[0];

          // Should be using APPS_SCRIPT_ENDPOINT_URL constant
          expect(url).toMatch(/^https:\/\/script\.google\.com\/macros\/s\//);
        }
      ),
      { numRuns: 50 }
    );
  });

  // **Validates: Requirements 9.3**
  it('should send every request to the exported APPS_SCRIPT_ENDPOINT_URL constant', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 50 }).filter(s => s.trim().length > 0),
        fc.option(fc.string({ maxLength: 100 }), { nil: undefined }),
        (nameGen, messageGen) => {
          const name = nameGen.trim();
          const message = messageGen ?? '';

          document.getElementById('user-name').value = name;
          document.getElementById('user-email').value = 'test@example.com';
          document.getElementById('user-phone').value = '9876543210';
          document.getElementById('user-message').value = message;

          global.fetch.mockClear();
          global.fetch.mockResolvedValue({ ok: true });

          const event = new Event('submit');
          event.preventDefault = () => {};
          submitInquiry(event);

          // Assert: request goes exactly to the configured constant,
          // so changing the constant changes where requests are sent
          expect(global.fetch).toHaveBeenCalledTimes(1);
          expect(global.fetch.mock.calls[0][0]).toBe(APPS_SCRIPT_ENDPOINT_URL);

          // makePostRequest must also honor the constant directly
          global.fetch.mockClear();
          makePostRequest({ name, email: 'test@example.com', phone: '9876543210' });
          expect(global.fetch.mock.calls[0][0]).toBe(APPS_SCRIPT_ENDPOINT_URL);
        }
      ),
      { numRuns: 50 }
    );
  });

  // **Validates: Requirements 9.3**
  it('should define the endpoint as a single exported constant, changeable without other code changes', async () => {
    const { readFileSync } = await import('node:fs');
    const { resolve } = await import('node:path');
    const { fileURLToPath } = await import('node:url');

    const dirname = resolve(fileURLToPath(import.meta.url), '..');
    const source = readFileSync(resolve(dirname, 'user-data-handler.js'), 'utf8');

    // The endpoint is declared once as an exported constant
    const declarations = source.match(/^export const APPS_SCRIPT_ENDPOINT_URL/gm) || [];
    expect(declarations.length).toBe(1);

    // Strip comments (the docstring legitimately contains example URLs)
    const codeOnly = source
      .replace(/\/\*[\s\S]*?\*\//g, '')   // block comments
      .replace(/^\s*\/\/.*$/gm, '');      // line comments

    // No hardcoded script.google.com URLs outside the constant declaration
    const constantLine = codeOnly.match(/^export const APPS_SCRIPT_ENDPOINT_URL.*$/m)[0];
    const restOfCode = codeOnly.replace(constantLine, '');
    expect(restOfCode).not.toMatch(/script\.google\.com/);

    // The constant is referenced by name wherever the request is made
    expect(restOfCode).toContain('fetch(APPS_SCRIPT_ENDPOINT_URL');
  });
});

describe('Property 15: Validation Rules Remain Unchanged from Legacy System', () => {
  it('should enforce same email format validation', () => {
    // Test that email validation regex works correctly
    const validEmails = [
      'test@example.com',
      'user.name@domain.co.uk',
      'a@b.c',
    ];

    const invalidEmails = [
      'notanemail',
      '@example.com',
      'user@',
      'user name@example.com',
    ];

    validEmails.forEach(email => {
      document.getElementById('user-email').value = email;
      document.getElementById('user-name').value = 'John';
      document.getElementById('user-phone').value = '9876543210';

      global.fetch.mockResolvedValue({ ok: true });
      const event = new Event('submit');
      event.preventDefault = () => {};
      submitInquiry(event);

      expect(global.fetch).toHaveBeenCalled();
      global.fetch.mockClear();
    });

    invalidEmails.forEach(email => {
      document.getElementById('user-email').value = email;
      document.getElementById('user-name').value = 'John';
      document.getElementById('user-phone').value = '9876543210';

      global.fetch.mockResolvedValue({ ok: true });
      const event = new Event('submit');
      event.preventDefault = () => {};
      submitInquiry(event);

      expect(global.fetch).not.toHaveBeenCalled();
      global.fetch.mockClear();
    });
  });

  // **Validates: Requirements 7.3**
  it('should accept/reject emails exactly as the legacy validation regex did', () => {
    // Legacy email validation: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    const LEGACY_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    fc.assert(
      fc.property(
        fc.oneof(
          // Structured email-like strings
          fc.record({
            local: fc.string({ minLength: 1, maxLength: 10 }).filter(s => !/[\s@]/.test(s)),
            domain: fc.string({ minLength: 1, maxLength: 10 }).filter(s => !/[\s@]/.test(s)),
            tld: fc.string({ minLength: 1, maxLength: 4 }).filter(s => !/[\s@]/.test(s)),
          }).map(({ local, domain, tld }) => `${local}@${domain}.${tld}`),
          // Arbitrary strings (including malformed emails)
          fc.string({ minLength: 0, maxLength: 30 }),
          // Known edge cases
          fc.constantFrom('', '@', 'a@', '@b', 'a@b', 'a@b.c', 'a b@c.d', 'a@b@c', 'a@b.', '.@b.c')
        ),
        (email) => {
          // The new system must agree with the legacy regex on every input
          expect(isValidEmail(email)).toBe(LEGACY_EMAIL_REGEX.test(email));
        }
      ),
      { numRuns: 200 }
    );
  });

  // **Validates: Requirements 7.3**
  it('should accept exactly 10-digit phones and reject all others, matching the legacy rule', () => {
    // Legacy phone validation: exactly 10 consecutive digits, nothing else
    const LEGACY_PHONE_REGEX = /^\d{10}$/;

    fc.assert(
      fc.property(
        fc.oneof(
          // Random digit strings of any length (0-15 digits)
          fc.nat(15).map(n => {
            let s = '';
            for (let i = 0; i < n; i++) s += '0123456789'[i % 10];
            return s;
          }),
          // Known edge cases: separators, non-digits, plus prefixes
          fc.constantFrom(
            '', '1', '123456789', '1234567890', '12345678901',
            '98765 43210', '98765-43210', '+919876543210',
            '987654321a', 'a987654321', '9876543210 ', ' 9876543210',
            '9876543210\n', '9876543210\t'
          )
        ),
        (phone) => {
          // isValidPhone must implement exactly the legacy 10-digit rule
          expect(isValidPhone(phone)).toBe(LEGACY_PHONE_REGEX.test(phone));
        }
      ),
      { numRuns: 200 }
    );
  });

  // **Validates: Requirements 7.3**
  it('isValidPhone() directly enforces the legacy 10-digit requirement', () => {
    // Exactly 10 digits: accepted
    expect(isValidPhone('9876543210')).toBe(true);
    expect(isValidPhone('0000000000')).toBe(true);
    expect(isValidPhone('9999999999')).toBe(true);

    // Fewer than 10 digits: rejected
    expect(isValidPhone('987654321')).toBe(false);
    expect(isValidPhone('')).toBe(false);
    expect(isValidPhone('1')).toBe(false);

    // More than 10 digits: rejected
    expect(isValidPhone('98765432101')).toBe(false);
    expect(isValidPhone('919876543210')).toBe(false);

    // 10 digits with separators or other characters: rejected
    expect(isValidPhone('98765 43210')).toBe(false);
    expect(isValidPhone('98765-43210')).toBe(false);
    expect(isValidPhone('+919876543210')).toBe(false);
    expect(isValidPhone('9876543210 ')).toBe(false);
    expect(isValidPhone(' 9876543210')).toBe(false);

    // Non-digit characters: rejected
    expect(isValidPhone('abcdefghij')).toBe(false);
    expect(isValidPhone('98765a3210')).toBe(false);
  });
});

describe('Property 19: Form Toggle Button Correctly Updates Toggle Icon', () => {
  it('should toggle form visibility and icon state', () => {
    fc.assert(
      fc.property(
        fc.nat(20),
        (numToggles) => {
          const form = document.getElementById('inquiry-form');
          const icon = document.getElementById('form-toggle-icon');

          form.classList.add('hidden');
          icon.textContent = '▼';

          for (let i = 0; i < numToggles; i++) {
            toggleInquiryForm();

            // After each toggle, verify consistency
            if (form.classList.contains('hidden')) {
              expect(icon.textContent).toBe('▼');
            } else {
              expect(icon.textContent).toBe('▲');
            }
          }
        }
      ),
      { numRuns: 50 }
    );
  });
});

// ---------------------------------------------------------------------------
// Unit tests: Task 4 - Response handling for successful submissions
// Validates: Requirements 3.4, 3.5, 8.6
// ---------------------------------------------------------------------------
import {
  handleSuccess as _handleSuccess,
  closeInquiryForm,
  clearInquiryForm as _clearInquiryForm,
} from './user-data-handler.js';

describe('Task 4: Successful submission response handling', () => {
  function fillForm() {
    document.getElementById('user-name').value = 'Jane Doe';
    document.getElementById('user-email').value = 'jane@example.com';
    document.getElementById('user-phone').value = '9876543210';
    document.getElementById('user-stream').value = 'Engineering';
    document.getElementById('user-message').value = 'Hello';
  }

  it('clears all five form fields on 200 response (Req 3.4)', async () => {
    fillForm();
    global.fetch.mockResolvedValue({ ok: true, status: 200 });

    const event = new Event('submit');
    event.preventDefault = () => {};
    submitInquiry(event);

    await new Promise(r => setTimeout(r, 50));

    expect(document.getElementById('user-name').value).toBe('');
    expect(document.getElementById('user-email').value).toBe('');
    expect(document.getElementById('user-phone').value).toBe('');
    expect(document.getElementById('user-stream').value).toBe('');
    expect(document.getElementById('user-message').value).toBe('');
  });

  it('closes a visible form on 200 response (Req 3.5, 8.6)', async () => {
    fillForm();
    const form = document.getElementById('inquiry-form');
    form.classList.remove('hidden'); // form open while user submits

    global.fetch.mockResolvedValue({ ok: true, status: 200 });

    const event = new Event('submit');
    event.preventDefault = () => {};
    submitInquiry(event);

    await new Promise(r => setTimeout(r, 50));

    expect(form.classList.contains('hidden')).toBe(true);
    expect(document.getElementById('form-toggle-icon').textContent).toBe('▼');
  });

  it('keeps form closed and does not re-open it if already hidden (Req 3.5, 8.6)', async () => {
    fillForm();
    const form = document.getElementById('inquiry-form');
    form.classList.remove('hidden'); // ensure defined start state

    closeInquiryForm();

    expect(form.classList.contains('hidden')).toBe(true);

    // Simulate a second success while hidden: form must stay hidden
    handleSuccess();
    expect(document.getElementById('inquiry-form').classList.contains('hidden')).toBe(true);
    expect(document.getElementById('form-toggle-icon').textContent).toBe('▼');
  });

  it('shows success toast on 200 response (Req 8.6 flow)', async () => {
    fillForm();
    global.fetch.mockResolvedValue({ ok: true, status: 200 });

    const event = new Event('submit');
    event.preventDefault = () => {};
    submitInquiry(event);

    await new Promise(r => setTimeout(r, 50));

    const toasts = Array.from(document.querySelectorAll('div')).filter(t =>
      t.textContent.includes('Thank you')
    );
    expect(toasts.length).toBeGreaterThan(0);
    expect(toasts[0].classList.contains('bg-emerald-600')).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Unit tests: Task 5 - Response handling for failed submissions
// Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.6
// ---------------------------------------------------------------------------

describe('Task 5: Failed submission response handling', () => {
  function fillForm() {
    document.getElementById('user-name').value = 'Jane Doe';
    document.getElementById('user-email').value = 'jane@example.com';
    document.getElementById('user-phone').value = '9876543210';
    document.getElementById('user-stream').value = 'Engineering';
    document.getElementById('user-message').value = 'Hello';
  }

  function submitForm() {
    const event = new Event('submit');
    event.preventDefault = () => {};
    submitInquiry(event);
  }

  const ERROR_TOAST_TEXT = '❌ Submission failed. Please try again or contact support.';

  function findErrorToast() {
    return Array.from(document.querySelectorAll('div')).find(t =>
      t.textContent.includes('Submission failed') && t.classList.contains('bg-red-600')
    );
  }

  beforeEach(() => {
    // Ensure form is open (visible) at start of each test
    document.getElementById('inquiry-form').classList.remove('hidden');
    document.getElementById('form-toggle-icon').textContent = '▲';
  });

  it.each([400, 500])('shows error toast on %d response (Req 5.1, 5.2, 5.3, 5.4)', async (status) => {
    fillForm();
    global.fetch.mockResolvedValue({ ok: false, status });

    submitForm();
    await new Promise(r => setTimeout(r, 50));

    const toast = findErrorToast();
    expect(toast).toBeTruthy();
    expect(toast.textContent).toBe(ERROR_TOAST_TEXT);
    expect(toast.classList.contains('bg-red-600')).toBe(true);
    expect(toast.classList.contains('text-white')).toBe(true);
    expect(toast.classList.contains('fixed')).toBe(true);
    expect(toast.classList.contains('top-4')).toBe(true);
    expect(toast.classList.contains('right-4')).toBe(true);
    expect(toast.classList.contains('z-50')).toBe(true);
  });

  it('shows error toast on network error (fetch rejects) (Req 5.1)', async () => {
    fillForm();
    global.fetch.mockRejectedValue(new TypeError('Failed to fetch'));

    submitForm();
    await new Promise(r => setTimeout(r, 50));

    const toast = findErrorToast();
    expect(toast).toBeTruthy();
    expect(toast.textContent).toBe(ERROR_TOAST_TEXT);
  });

  it('preserves all five form fields on 400 error (Req 5.6)', async () => {
    fillForm();
    global.fetch.mockResolvedValue({ ok: false, status: 400 });

    submitForm();
    await new Promise(r => setTimeout(r, 50));

    expect(document.getElementById('user-name').value).toBe('Jane Doe');
    expect(document.getElementById('user-email').value).toBe('jane@example.com');
    expect(document.getElementById('user-phone').value).toBe('9876543210');
    expect(document.getElementById('user-stream').value).toBe('Engineering');
    expect(document.getElementById('user-message').value).toBe('Hello');
  });

  it('preserves all five form fields on 500 error (Req 5.6)', async () => {
    fillForm();
    global.fetch.mockResolvedValue({ ok: false, status: 500 });

    submitForm();
    await new Promise(r => setTimeout(r, 50));

    expect(document.getElementById('user-name').value).toBe('Jane Doe');
    expect(document.getElementById('user-email').value).toBe('jane@example.com');
    expect(document.getElementById('user-phone').value).toBe('9876543210');
    expect(document.getElementById('user-stream').value).toBe('Engineering');
    expect(document.getElementById('user-message').value).toBe('Hello');
  });

  it('preserves all five form fields on network error (Req 5.6)', async () => {
    fillForm();
    global.fetch.mockRejectedValue(new TypeError('Network unreachable'));

    submitForm();
    await new Promise(r => setTimeout(r, 50));

    expect(document.getElementById('user-name').value).toBe('Jane Doe');
    expect(document.getElementById('user-email').value).toBe('jane@example.com');
    expect(document.getElementById('user-phone').value).toBe('9876543210');
    expect(document.getElementById('user-stream').value).toBe('Engineering');
    expect(document.getElementById('user-message').value).toBe('Hello');
  });

  it.each([400, 500])('keeps form visible and open on %d error - no hidden class, icon stays ▲ (Req 5.6)', async (status) => {
    fillForm();
    const form = document.getElementById('inquiry-form');
    form.classList.remove('hidden');
    document.getElementById('form-toggle-icon').textContent = '▲';

    global.fetch.mockResolvedValue({ ok: false, status });

    submitForm();
    await new Promise(r => setTimeout(r, 50));

    expect(form.classList.contains('hidden')).toBe(false);
    expect(document.getElementById('form-toggle-icon').textContent).toBe('▲');
  });

  it('keeps form visible and open on network error (Req 5.6)', async () => {
    fillForm();
    const form = document.getElementById('inquiry-form');
    form.classList.remove('hidden');

    global.fetch.mockRejectedValue(new Error('Network down'));

    submitForm();
    await new Promise(r => setTimeout(r, 50));

    expect(form.classList.contains('hidden')).toBe(false);
    expect(document.getElementById('form-toggle-icon').textContent).toBe('▲');
  });

  it('handleError() displays error toast without clearing fields or closing form (Req 5.1, 5.2, 5.6)', () => {
    fillForm();
    const form = document.getElementById('inquiry-form');
    form.classList.remove('hidden');

    handleError();

    const toast = findErrorToast();
    expect(toast).toBeTruthy();
    expect(toast.textContent).toBe(ERROR_TOAST_TEXT);
    expect(document.getElementById('user-name').value).toBe('Jane Doe');
    expect(form.classList.contains('hidden')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Unit tests: Task 6 - Unified toast notification function
// Validates: Requirements 4.1, 4.2, 4.3, 4.4, 4.5, 5.1, 5.2, 5.3, 5.4, 5.5
// ---------------------------------------------------------------------------

describe('Task 6: Unified showToast(message, type) function', () => {
  const SUCCESS_TOAST_TEXT = '✅ Thank you! We will contact you shortly.';
  const ERROR_TOAST_TEXT = '❌ Submission failed. Please try again or contact support.';

  function findAllToasts() {
    return Array.from(document.querySelectorAll('div')).filter(t =>
      t.classList.contains('z-50') && t.classList.contains('fixed')
    );
  }

  it('handleSuccess() shows success toast via showToast (Req 4.1, 4.2, 4.3)', () => {
    handleSuccess();

    const toast = findAllToasts().find(t => t.textContent === SUCCESS_TOAST_TEXT);
    expect(toast).toBeTruthy();
    expect(toast.classList.contains('bg-emerald-600')).toBe(true);
    expect(toast.classList.contains('bg-red-600')).toBe(false);
    expect(toast.classList.contains('text-white')).toBe(true);
    expect(toast.classList.contains('fixed')).toBe(true);
    expect(toast.classList.contains('top-4')).toBe(true);
    expect(toast.classList.contains('right-4')).toBe(true);
  });

  it('handleError() shows error toast via showToast (Req 5.1, 5.2, 5.3, 5.4)', () => {
    handleError();

    const toast = findAllToasts().find(t => t.textContent === ERROR_TOAST_TEXT);
    expect(toast).toBeTruthy();
    expect(toast.classList.contains('bg-red-600')).toBe(true);
    expect(toast.classList.contains('bg-emerald-600')).toBe(false);
    expect(toast.classList.contains('text-white')).toBe(true);
    expect(toast.classList.contains('fixed')).toBe(true);
    expect(toast.classList.contains('top-4')).toBe(true);
    expect(toast.classList.contains('right-4')).toBe(true);
  });

  it('showToast defaults to success type when type omitted', () => {
    showToast(SUCCESS_TOAST_TEXT);

    const toast = findAllToasts().find(t => t.textContent === SUCCESS_TOAST_TEXT);
    expect(toast).toBeTruthy();
    expect(toast.classList.contains('bg-emerald-600')).toBe(true);
  });

  it('showToast applies emerald background for success type', () => {
    showToast('custom message', 'success');

    const toast = findAllToasts().find(t => t.textContent === 'custom message');
    expect(toast).toBeTruthy();
    expect(toast.classList.contains('bg-emerald-600')).toBe(true);
    expect(toast.classList.contains('bg-red-600')).toBe(false);
  });

  it('showToast applies red background for error type', () => {
    showToast('custom message', 'error');

    const toast = findAllToasts().find(t => t.textContent === 'custom message');
    expect(toast).toBeTruthy();
    expect(toast.classList.contains('bg-red-600')).toBe(true);
    expect(toast.classList.contains('bg-emerald-600')).toBe(false);
  });

  it('toast is positioned top-right with high z-index (Req 4.5, 4.2, 5.4)', () => {
    showToast('positioning test', 'success');

    const toast = findAllToasts().find(t => t.textContent === 'positioning test');
    expect(toast.classList.contains('fixed')).toBe(true);
    expect(toast.classList.contains('top-4')).toBe(true);
    expect(toast.classList.contains('right-4')).toBe(true);
    expect(toast.classList.contains('z-50')).toBe(true);
  });

  it('toast sets exact text content passed as message', () => {
    showToast('exact text content test', 'error');
    const toast = findAllToasts().find(t => t.textContent === 'exact text content test');
    expect(toast).toBeTruthy();
    expect(toast.textContent).toBe('exact text content test');
  });

  it('toast remains in DOM before 3 seconds and is removed after 3 seconds (Req 4.4, 4.5, 5.5)', async () => {
    vi.useFakeTimers();
    try {
      showToast(SUCCESS_TOAST_TEXT, 'success');

      let toast = findAllToasts().find(t => t.textContent === SUCCESS_TOAST_TEXT);
      expect(toast).toBeTruthy();
      expect(document.body.contains(toast)).toBe(true);

      // Just before 3s the toast is still visible
      vi.advanceTimersByTime(2999);
      expect(document.body.contains(toast)).toBe(true);

      // After 3s the toast is removed
      vi.advanceTimersByTime(1);
      expect(document.body.contains(toast)).toBe(false);
      expect(findAllToasts().length).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('error toast auto-dismisses after 3 seconds (Req 5.5)', async () => {
    vi.useFakeTimers();
    try {
      showToast(ERROR_TOAST_TEXT, 'error');

      let toast = findAllToasts().find(t => t.textContent === ERROR_TOAST_TEXT);
      expect(toast).toBeTruthy();

      vi.advanceTimersByTime(3000);
      expect(document.body.contains(toast)).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('showToast can display success and error toasts simultaneously with distinct styles', () => {
    showToast(SUCCESS_TOAST_TEXT, 'success');
    showToast(ERROR_TOAST_TEXT, 'error');

    const success = findAllToasts().find(t => t.textContent === SUCCESS_TOAST_TEXT);
    const error = findAllToasts().find(t => t.textContent === ERROR_TOAST_TEXT);
    expect(success.classList.contains('bg-emerald-600')).toBe(true);
    expect(error.classList.contains('bg-red-600')).toBe(true);
  });
});
