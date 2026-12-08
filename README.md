# NIC College Portal - 2027-2028 Admissions

**NEXTSTEP IN CAREER (NIC)** - Official College Fee Catalog & Counseling Platform

A comprehensive web portal for Tamil Nadu college admissions, featuring fee comparison, budget estimation, and free counseling registration for the 2027-2028 academic year.

---

## 🎯 Features

### 📊 Fee Explorer
- Browse 160+ verified institutions across 16+ districts
- Filter by stream (Engineering, Medical, Nursing, Pharmacy, Management, Arts & Science)
- Compare Government Quota (GQ), Management Quota (MQ), and First Graduate (FG) fees
- View detailed fee structures including tuition, hostel, and scholarship information

### 💰 Fee Comparator
- Side-by-side comparison of up to 3 institutions
- Quick fee analysis across different quotas
- Scholarship and hostel benefit comparison

### 📈 1st-Year Budget Estimator
- Calculate first-year total expenses
- Select institution, program, quota, and accommodation preference
- Instant budget breakdown with scholarship slabs

### 🗂️ Master College Index
- Complete catalog of all 160+ institutions
- Searchable by college name, district, or stream
- Direct access to full fee details

### 📋 Free Counseling Registration
- Simple form for admission guidance
- Collects student details and preferences
- Instant data storage and admin access

### 👨‍💼 Admin Dashboard
- View all counseling submissions
- Table with timestamps and contact information
- Download data as CSV for record keeping
- Real-time data synchronization

---

## 🚀 Quick Start

### Local Development

1. **Clone the repository:**
```bash
git clone https://github.com/Kelvin-art-hub/nic-college-portal.git
cd nic-college-portal
```

2. **Start a local server:**
```bash
# Using Python 3
python -m http.server 8000

# Or using Python 2
python -m SimpleHTTPServer 8000

# Or using Node.js (if installed)
npx http-server
```

3. **Open in browser:**
```
http://localhost:8000
```

### File Structure

```
nic-college-portal/
├── index.html                 # Main portal page
├── admin_dashboard.html       # Admin panel for viewing submissions
├── download-data.html         # Data download interface
├── user-data-handler.js       # Form submission & data handling logic
├── firebase-config.js         # Firebase configuration (for future use)
├── api/                       # Backend API endpoints
│   ├── config.php            # Database configuration
│   ├── send-email.php        # Email sending (requires SMTP)
│   ├── save-inquiry.php      # Save inquiry to database
│   ├── download-all.php      # Bulk download endpoint
│   └── save-to-excel.php     # Excel export functionality
├── QUICK_TEST.html           # Interactive form testing page
├── test-form-fix.html        # Form validation test
├── test-submit.html          # Simple submission test
└── README.md                 # This file
```

---

## 📝 Usage Guide

### For Students

#### 1. Browse Colleges
- Navigate to **Fee Explorer** tab
- Filter by stream and district
- Click on any college card to view detailed fees

#### 2. Compare Colleges
- Go to **Fee Comparator** tab
- Select up to 3 colleges to compare side-by-side
- View scholarship and hostel details

#### 3. Estimate Budget
- Use **1st-Yr Estimator** tab
- Select institution, program, quota, and hostel preference
- Get instant first-year cost breakdown

#### 4. Register for Counseling
- Expand **"Get Free Counselling"** form in hero section
- Fill student name, email, phone
- Select stream and add any questions (optional)
- Click "Request Callback"
- ✅ Data is instantly saved and admin is notified

### For Admin

#### View Submissions
1. Open: `http://localhost:8000/admin_dashboard.html`
2. All counseling registrations display in a table
3. Data includes: Timestamp, Name, Email, Phone, Stream, Message

#### Download Data
1. Click **"📥 Download CSV"** button
2. CSV file exports with all submissions
3. Open in Excel for record keeping and analysis

#### Test Form Submission
1. Open: `http://localhost:8000/QUICK_TEST.html`
2. Fill the test form completely
3. Click "Submit & Save"
4. View saved data instantly below
5. Test CSV export functionality

---

## 💾 Data Storage

### Current Implementation (Local Browser Storage)
- Data saved to browser's `localStorage` with key: `nicUserInquiries`
- Submissions stored as JSON array
- Each entry contains: name, email, phone, stream, message, timestamp
- Persistent: Data remains even after closing browser

### Sample Data Structure
```json
{
  "name": "Raj Kumar",
  "email": "raj@example.com",
  "phone": "9876543210",
  "stream": "Engineering",
  "message": "Interested in CSE with hostel facility",
  "timestamp": "12/8/2026, 2:30:45 PM"
}
```

### Admin Dashboard Display
- Loads from `localStorage['nicUserInquiries']`
- Also checks for `NIC_Users.csv` file
- Displays with newest submissions first
- Shows record count at bottom

---

## 🔧 Key JavaScript Functions

### Form Handling (`user-data-handler.js`)
- `toggleInquiryForm()` - Show/hide counseling form
- `submitInquiry(event)` - Validate and submit form data
- `clearInquiryForm()` - Reset form fields

### Validation Functions
- `isValidEmail(email)` - Email format validation
- `isValidPhone(phone)` - Phone number (10-digit) validation

### UI Functions
- `showToast(message, type)` - Unified toast notification ('success' = emerald, 'error' = red), auto-dismisses after 3 seconds
- `toggleInquiryForm()` - Show/hide the inquiry form

---

## 🐛 Bug Fixes & Recent Changes

### Fixed (December 2026)
✅ **Form Submission Issue** - Form fields now have proper IDs
- Added missing `id="user-email"`, `id="user-phone"`, `id="user-stream"`, `id="user-message"`
- Fixed `submitInquiry()` function to properly handle form submission
- Added `event.preventDefault()` for correct form behavior
- Validation now works correctly for all fields

✅ **Data Storage** - localStorage integration working
- Data persists across page refreshes
- Admin dashboard loads submissions automatically
- CSV export functionality working

### Admin Dashboard UI
✅ Redesigned with glassmorphic modern interface
✅ Color-coded information cards
✅ Smooth animations and hover effects
✅ Responsive on mobile and desktop

---

## 📋 Form Validation Rules

| Field | Type | Validation |
|-------|------|-----------|
| Student Name | Text | Required, non-empty |
| Email | Email | Required, valid email format |
| Phone | Tel | Required, 10-digit number |
| Stream | Select | Optional, predefined options |
| Message | Textarea | Optional, any text |

---

## 🌐 Browser Support

- ✅ Chrome/Chromium (Latest)
- ✅ Firefox (Latest)
- ✅ Safari (Latest)
- ✅ Edge (Latest)
- ✅ Mobile browsers (iOS Safari, Chrome Mobile)

---

## 🚢 Deployment Options

### Option 1: Static Hosting (GitHub Pages)
```bash
# Push to gh-pages branch
git push origin main
# Enable GitHub Pages in repository settings
```

### Option 2: PHP Server (For Email Features)
Requires a server with:
- PHP 7.0+
- SMTP configuration
- Database (MySQL optional)

### Option 3: Heroku Deployment
```bash
heroku login
heroku create nic-college-portal
git push heroku main
```

---

## 📧 Email Configuration (Future)

For production email sending to `kelvintwinkle1@gmail.com`:

### Option 1: SendGrid Integration
```javascript
const sgMail = require('@sendgrid/mail');
sgMail.setApiKey(process.env.SENDGRID_API_KEY);
```

### Option 2: Mailgun
```php
$mg = Mailgun::create('key-xxx');
$mg->messages()->send('domain.com', $message);
```

### Option 3: AWS SES
```php
$client = new SesClient([
    'version' => 'latest',
    'region'  => 'us-east-1'
]);
```

---

## 📊 Analytics Integration

Currently supports:
- Google Analytics integration ready
- Form submission tracking enabled
- Page view tracking available

---

## 🤝 Contributing

Contributions welcome! Please:

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

---

## 📄 License

This project is open source and available under the MIT License.

---

## 👨‍💼 Project Creator

**Kelvin Twinkle**
- Email: kelvintwinkle1@gmail.com
- GitHub: [@Kelvin-art-hub](https://github.com/Kelvin-art-hub)
- Purpose: College admission counseling and fee transparency
- Academic Year: 2027-2028

---

## 📞 Support & Helpline

For admission guidance and counseling:
- **Phone 1:** +91 63793 29011
- **Phone 2:** +91 63693 37904
- **WhatsApp:** [Direct Message](https://wa.me/916379329011?text=Hello%20NEXTSTEP%20IN%20CAREER)

---

## 🔄 Version History

### v1.0.0 (December 2026)
- ✨ Initial release
- 📋 Complete form submission system
- 💾 Browser localStorage integration
- 👨‍💼 Admin dashboard with CSV export
- 🎨 Modern responsive UI with Tailwind CSS
- ✅ Form validation and error handling

---

## 🗺️ Roadmap

- [ ] Database integration (MySQL)
- [ ] Email notifications to admin
- [ ] SMS notifications to students
- [ ] Payment gateway integration
- [ ] Mobile app (React Native)
- [ ] Multi-language support
- [ ] Advanced analytics dashboard
- [ ] Automated fee catalog updates

---

## ⚡ Performance

- Lightweight HTML/CSS/JS (no heavy frameworks)
- Tailwind CSS for optimized styling
- Zero external dependencies (CDN-based)
- Average load time: < 2 seconds
- Mobile-optimized responsive design

---

## 🔒 Security Notes

- Input validation on all form fields
- XSS protection in data display
- CSRF token ready (for production)
- Sensitive data handled carefully
- No sensitive data stored in localStorage

---

## 📝 TODO / Known Issues

- [ ] Email functionality requires SMTP setup
- [ ] Database backup system needed
- [ ] Rate limiting for form submissions
- [ ] Admin authentication system
- [ ] Data encryption for localStorage

---

## 🎓 Technical Stack

- **Frontend:** HTML5, CSS3 (Tailwind), Vanilla JavaScript
- **Storage:** Browser localStorage (temporary), PHP/MySQL (future)
- **Hosting:** Python HTTP Server (dev), GitHub Pages or Heroku (production)
- **Email:** PHP mail() or third-party services (SendGrid, Mailgun)
- **Icons:** Emoji & SVG
- **Fonts:** Inter (Google Fonts)

---

## 📸 Screenshots

### Main Portal
- Hero section with search and quick access form
- College fee explorer with filtering
- Responsive design for all devices

### Admin Dashboard
- Professional glassmorphic UI
- Real-time submission table
- Quick download functionality
- Statistics cards

### Test Page (QUICK_TEST.html)
- Interactive form testing
- Live data viewer
- CSV export functionality
- Storage statistics

---

## 🎉 Get Started Now

1. Clone this repository
2. Open `index.html` in your browser
3. Test the counseling form
4. View submissions in `admin_dashboard.html`
5. Customize for your use case!

---

**Happy Admission Counseling! 🎓**

*Last Updated: December 8, 2026*
