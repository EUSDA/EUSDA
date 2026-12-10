const mongoose = require('mongoose');
const dotenv = require('dotenv');
const Admin = require('../models/Admin');
const { ensureDefaultCategories } = require('../services/c2bCategoryService');

dotenv.config();

const connectdb = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('MongoDB connected');

    // Migrate legacy admin documents missing role / isActive without breaking existing logins
    await Admin.updateMany(
      { $or: [{ role: null }, { role: { $exists: false } }] },
      { $set: { role: "admin" } }
    );
    await Admin.updateMany(
      { isActive: { $exists: false } },
      { $set: { isActive: true } }
    );

    // Seeding logic
    const username = process.env.ADMIN_USERNAME || 'admin'; // Default username if not provided in .env
    const password = process.env.ADMIN_PASSWORD || 'admin123'; // Default password if not provided in .env

    // Check if a default admin already exists
    const existingAdmin = await Admin.findOne({ username });
    if (existingAdmin) {
      console.log('Default EUSDA admin already exists');
    } else {
      // Create the default admin user
      const admin = new Admin({ username, password, role: 'admin', isActive: true });
      await admin.save();
      console.log('Default EUSDA admin user created:', admin.username);
    }

    await ensureDefaultCategories();
    console.log('Default C2B transaction categories ensured');
  } catch (err) {
    console.log('MongoDB connection error:', err);
    process.exit(1); // Exit the process with an error code
  }
};

module.exports = connectdb;
