const jwt = require('jsonwebtoken');
const User = require('../models/User');

function signToken(userId) {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

function isValidEmail(email) {
  return typeof email === 'string' && /^\S+@\S+\.\S+$/.test(email.trim());
}

exports.register = async (req, res) => {
  try {
    const { name, email, password, homeCurrency } = req.body;

    if (!name || !name.trim() || name.trim().length < 2) {
      return res.status(400).json({ message: 'Name must be at least 2 characters.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ message: 'Please provide a valid email address.' });
    }
    if (!password || password.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters.' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      homeCurrency: (homeCurrency || 'INR').toUpperCase().slice(0, 3),
    });

    const token = signToken(user._id);
    return res.status(201).json({ token, user });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Registration failed.' });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!isValidEmail(email) || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = signToken(user._id);
    return res.json({ token, user });
  } catch (error) {
    return res.status(500).json({ message: 'Login failed.' });
  }
};

exports.logout = (_req, res) => {
  return res.json({ message: 'Logged out successfully.' });
};

exports.getMe = (req, res) => {
  return res.json({ user: req.user });
};

exports.updateProfile = async (req, res) => {
  try {
    const { name, homeCurrency, bio, currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    if (name !== undefined) {
      if (!name.trim() || name.trim().length < 2) {
        return res.status(400).json({ message: 'Name must be at least 2 characters.' });
      }
      user.name = name.trim();
    }

    if (homeCurrency !== undefined) {
      const code = String(homeCurrency).toUpperCase().trim();
      if (!/^[A-Z]{3}$/.test(code)) {
        return res.status(400).json({ message: 'Currency must be a 3-letter ISO code (e.g. INR, USD).' });
      }
      user.homeCurrency = code;
    }

    if (bio !== undefined) {
      user.bio = String(bio).slice(0, 300);
    }

    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({ message: 'Current password is required to set a new password.' });
      }
      if (newPassword.length < 8) {
        return res.status(400).json({ message: 'New password must be at least 8 characters.' });
      }
      const matches = await user.comparePassword(currentPassword);
      if (!matches) {
        return res.status(401).json({ message: 'Current password is incorrect.' });
      }
      user.password = newPassword;
    }

    await user.save();
    return res.json({ user });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update profile.' });
  }
};
