const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body } = require('express-validator');
const db = require('../database/baglanti');
const { authenticate } = require('../middleware/kimlik-dogrulama.ortakatman');
const { handleValidation } = require('../middleware/dogrulama.ortakatman');

const router = express.Router();

router.post('/login', [
  body('email').isEmail().withMessage('geçerli bir e-posta adresi girin'),
  body('password').notEmpty().withMessage('şifre gereklidir'),
  handleValidation
], async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = db.prepare(`
      SELECT id, name, email, password, role, status, avatar
      FROM users 
      WHERE email = ?
    `).get(email);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'geçersiz e-posta veya şifre'
      });
    }

    if (user.status !== 'active') {
      return res.status(401).json({
        success: false,
        message: 'hesabınız devre dışı bırakıldı. Yönetici ile iletişime geçin.'
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'geçersiz e-posta veya şifre'
      });
    }

    // Generate JWT token
    const token = jwt.sign(
      { userId: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );

    // Remove password from response
    const { password: _, ...userWithoutPassword } = user;

    res.json({
      success: true,
      message: 'Giriş başarılıdı',
      data: {
        user: {
          id: String(userWithoutPassword.id),
          name: userWithoutPassword.name,
          email: userWithoutPassword.email,
          role: userWithoutPassword.role,
          status: userWithoutPassword.status,
          avatar: userWithoutPassword.avatar
        },
        token
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/auth/me
 * @desc    Get current user profile
 * @access  Private
 */
router.get('/me', authenticate, (req, res) => {
  res.json({
    success: true,
    data: {
      user: {
        id: String(req.user.id),
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        status: req.user.status,
        avatar: req.user.avatar
      }
    }
  });
});

/**
 * @route   PUT /api/auth/profile
 * @desc    Update current user profile
 * @access  Private
 */
router.put('/profile', [
  authenticate,
  body('name').optional().trim().isLength({ min: 2 }).withMessage('Ad en az 2 karakter olmalıdır'),
  body('email').optional().isEmail().withMessage('Geçerli bir e-posta adresi girin'),
  handleValidation
], (req, res, next) => {
  try {
    const { name, email } = req.body;
    const userId = req.user.id;
    const userRole = req.user.role;

    // Check what fields the user can edit based on role
    let updates = [];
    let params = [];

    // All users can edit their name
    if (name) {
      updates.push('name = ?');
      params.push(name);
    }

    // Admin and teacher can edit email
    if (email && (userRole === 'admin' || userRole === 'teacher')) {
      // Check if email already exists
      const existingUser = db.prepare(
        'SELECT id FROM users WHERE email = ? AND id != ?'
      ).get(email, userId);

      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: 'Bu e-posta adresi zaten kullanılıyor'
        });
      }

      updates.push('email = ?');
      params.push(email);
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Güncellenecek alan bulunamadı'
      });
    }

    params.push(userId);

    const sql = `UPDATE users SET ${updates.join(', ')} WHERE id = ?`;
    db.prepare(sql).run(...params);

    // Get updated user
    const updatedUser = db.prepare(`
      SELECT id, name, email, role, status, avatar
      FROM users 
      WHERE id = ?
    `).get(userId);

    res.json({
      success: true,
      message: 'Profil başarıyla güncellendi',
      data: {
        user: {
          id: String(updatedUser.id),
          name: updatedUser.name,
          email: updatedUser.email,
          role: updatedUser.role,
          status: updatedUser.status,
          avatar: updatedUser.avatar
        }
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   POST /api/auth/logout
 * @desc    Logout user (client-side token removal)
 * @access  Private
 */
router.post('/logout', authenticate, (req, res) => {
  // JWT is stateless, so logout is handled client-side
  // This endpoint is for API consistency
  res.json({
    success: true,
    message: 'Çıkış yapıldı'
  });
});

module.exports = router;
