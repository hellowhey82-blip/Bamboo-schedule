# Resort Schedule Management System

Welcome to your resort schedule management application!

## 🚀 Quick Start

### 1. Set up Supabase

1. Go to [supabase.com](https://supabase.com) and create a new project
2. Once created, go to **Project Settings** → **API**
3. Copy your **Project URL**, **anon/public key**, and **service role key** (server-only)
4. Create a `.env.local` file in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=your_project_url_here
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key_here
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
ADMIN_PASSWORD=resort2025
```

### 2. Create Database Tables

1. In your Supabase project, go to **SQL Editor**
2. Open the `schema.sql` file from this project
3. Copy all the SQL code
4. Paste it into the Supabase SQL Editor
5. Click **Run** to create the tables

### 3. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to see the calendar.

## 📱 Features

### User View (Main Page)
- **Desktop**: Monthly calendar grid with color-coded events
- **Mobile**: List view with date grouping
- **Click any event** to see detailed preparation information

### Admin Panel
- Access at `/admin` (password: `resort2025`)
- **Create/Edit/Delete Events**: Full event management
- **Create/Edit/Delete Categories**: Custom category management with color coding
- **Priority Levels**: Low, Medium, High
- **Detailed Information**: Summary + preparation details for each event

## 🎨 Event Priority Colors

- 🔴 **High Priority**: Red
- 🟡 **Medium Priority**: Amber
- 🟢 **Low Priority**: Green

## 📂 Project Structure

```
resort-schedule/
├── app/
│   ├── page.tsx              # User calendar view
│   ├── admin/
│   │   ├── page.tsx          # Admin dashboard
│   │   ├── login/page.tsx    # Admin login
│   │   └── layout.tsx        # Admin auth check
│   └── api/
│       └── auth/route.ts     # Authentication API
├── components/
│   ├── calendar/
│   │   ├── CalendarGrid.tsx       # Main calendar component
│   │   └── EventDetailModal.tsx   # Event detail popup
│   └── admin/
│       ├── EventForm.tsx          # Create/edit event form
│       └── CategoryForm.tsx       # Create/edit category form
├── lib/
│   ├── supabase.ts           # Database client & helpers
│   ├── auth.ts               # Authentication helpers
│   └── utils.ts              # Utility functions
└── schema.sql                # Database schema

```

## 🔐 Admin Access

**URL**: `/admin`  
**Default Password**: `resort2025`

To change the password, update `ADMIN_PASSWORD` in your `.env.local` file.

## 🚀 Deployment

### Deploy to Vercel

1. Push your code to GitHub
2. Go to [vercel.com](https://vercel.com)
3. Import your repository
4. Add environment variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ADMIN_PASSWORD`
5. Deploy!

## 📝 Usage Tips

### Creating Events
1. Login to admin panel
2. Click "Add Event"
3. Fill in:
   - **Title**: Event name
   - **Date**: When it happens
   - **Time**: Optional start/end times
   - **Category**: Optional categorization
   - **Priority**: How urgent (affects color)
   - **Summary**: One-line description (shown on calendar)
   - **Details**: Full preparation instructions (shown in modal)

### Creating Categories
1. In admin panel, click "Add Category"
2. Choose a name and color
3. Use categories to organize events by type

## 🎯 Next Steps

- [ ] Set up your Supabase project
- [ ] Run the database schema
- [ ] Configure environment variables
- [ ] Test the application locally
- [ ] Create your first event
- [ ] Deploy to Vercel

## 💡 Support

If you encounter any issues:
1. Check that Supabase is properly configured
2. Verify environment variables are set
3. Ensure database tables were created successfully
4. Check browser console for errors

---

Built with Next.js, Supabase, and Tailwind CSS ✨
