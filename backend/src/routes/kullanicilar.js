const express = require('express');
const bcrypt = require('bcryptjs');
const { body, param, query } = require('express-validator');
const db = require('../database/baglanti');
const { authenticate, authorize } = require('../middleware/kimlik-dogrulama.ortakatman');
const { handleValidation } = require('../middleware/dogrulama.ortakatman');

const router = express.Router();

/**
 * @route   GET /api/users
 * @desc    Get all users (admin only)
 * @access  Private/Admin
 */
router.get('/', [
  authenticate,
  authorize('admin'),
  query('role').optional().isIn(['admin', 'teacher', 'student']).withMessage('Geçersiz rol'),
  query('status').optional().isIn(['active', 'inactive']).withMessage('Geçersiz durum'),
  query('search').optional().trim(),
  handleValidation
], (req, res, next) => {
  try {
    const { role, status, search } = req.query;

    let sql = `
      SELECT id, name, email, role, status, avatar, created_at
      FROM users
      WHERE 1=1
    `;
    const params = [];

    if (role) {
      sql += ' AND role = ?';
      params.push(role);
    }

    if (status) {
      sql += ' AND status = ?';
      params.push(status);
    }

    if (search) {
      sql += ' AND (name LIKE ? OR email LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    sql += ' ORDER BY created_at DESC';

    const users = db.prepare(sql).all(...params);

    res.json({
      success: true,
      data: users.map(user => ({
        id: String(user.id),
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
        avatar: user.avatar
      }))
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/users/:id
 * @desc    Get user by ID (admin only)
 * @access  Private/Admin
 */
router.get('/:id', [
  authenticate,
  authorize('admin'),
  param('id').isInt().withMessage('Geçersiz kullanıcının ID'),
  handleValidation
], (req, res, next) => {
  try {
    const user = db.prepare(`
      SELECT id, name, email, role, status, avatar, created_at
      FROM users 
      WHERE id = ?
    `).get(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Kullanıcı bulunamadı'
      });
    }

    res.json({
      success: true,
      data: {
        id: String(user.id),
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
        avatar: user.avatar
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   POST /api/users
 * @desc    Create new user (admin only)
 * @access  Private/Admin
 */
router.post('/', [
  authenticate,
  authorize('admin'),
  body('name').trim().isLength({ min: 2 }).withMessage('Ad en az 2 karakter olmalıdır'),
  body('email').isEmail().withMessage('Geçerli bir e-posta adresi girin'),
  body('password').isLength({ min: 6 }).withMessage('Şifre en az 6 karakter olmalıdır'),
  body('role').optional().isIn(['admin', 'teacher', 'student']).withMessage('Geçersiz rol'),
  handleValidation
], async (req, res, next) => {
  try {
    const { name, email, password, role = 'student' } = req.body;

    // Check if email exists
    const existingUser = db.prepare('SELECT id FROM users WHERE email = ?').get(email);

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'Bu e-posta adresi zaten kullanılıyor'
      });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Insert user
    const result = db.prepare(`
      INSERT INTO users (name, email, password, role, status)
      VALUES (?, ?, ?, ?, 'active')
    `).run(name, email, hashedPassword, role);

    const newUser = db.prepare(`
      SELECT id, name, email, role, status, avatar
      FROM users 
      WHERE id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json({
      success: true,
      message: 'Kullanıcı başarıyla oluşturuldu',
      data: {
        id: String(newUser.id),
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        status: newUser.status,
        avatar: newUser.avatar
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   PUT /api/users/:id
 * @desc    Update user (admin only)
 * @access  Private/Admin
 */
router.put('/:id', [
  authenticate,
  authorize('admin'),
  param('id').isInt().withMessage('Geçersiz kullanıcı ID'),
  body('name').optional().trim().isLength({ min: 2 }).withMessage('Ad en az 2 karakter olmalıdır'),
  body('email').optional().isEmail().withMessage('Geçerli bir e-posta adresi girin'),
  body('role').optional().isIn(['admin', 'teacher', 'student']).withMessage('Geçersiz rol'),
  body('status').optional().isIn(['active', 'inactive']).withMessage('Geçersiz durum'),
  handleValidation
], (req, res, next) => {
  try {
    const { name, email, role, status } = req.body;
    const userId = req.params.id;

    // Check if user exists
    const user = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Kullanıcı bulunamadı'
      });
    }

    // Check if email is taken by another user
    if (email) {
      const existingUser = db.prepare(
        'SELECT id FROM users WHERE email = ? AND id != ?'
      ).get(email, userId);

      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: 'Bu e-posta adresi zaten kullanılıyor'
        });
      }
    }

    // Build update query
    const updates = [];
    const params = [];

    if (name) { updates.push('name = ?'); params.push(name); }
    if (email) { updates.push('email = ?'); params.push(email); }
    if (role) { updates.push('role = ?'); params.push(role); }
    if (status) { updates.push('status = ?'); params.push(status); }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Güncellenecek alan bulunamadı'
      });
    }

    params.push(userId);

    db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...params);

    const updatedUser = db.prepare(`
      SELECT id, name, email, role, status, avatar
      FROM users 
      WHERE id = ?
    `).get(userId);

    res.json({
      success: true,
      message: 'Kullanıcı başarıyla güncellendi',
      data: {
        id: String(updatedUser.id),
        name: updatedUser.name,
        email: updatedUser.email,
        role: updatedUser.role,
        status: updatedUser.status,
        avatar: updatedUser.avatar
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   PATCH /api/users/:id/status
 * @desc    Toggle user status (admin only)
 * @access  Private/Admin
 */
router.patch('/:id/status', [
  authenticate,
  authorize('admin'),
  param('id').isInt().withMessage('Geçersiz kullanıcı ID'),
  handleValidation
], (req, res, next) => {
  try {
    const userId = req.params.id;

    const user = db.prepare('SELECT id, status FROM users WHERE id = ?').get(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Kullanıcı bulunamadı'
      });
    }

    const newStatus = user.status === 'active' ? 'inactive' : 'active';

    db.prepare('UPDATE users SET status = ? WHERE id = ?').run(newStatus, userId);

    res.json({
      success: true,
      message: `Kullanıcı ${newStatus === 'active' ? 'aktifleştirildi' : 'pasifleştirildi'}`,
      data: { status: newStatus }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   PATCH /api/users/:id/reset-password
 * @desc    Reset user password (admin only)
 * @access  Private/Admin
 */
router.patch('/:id/reset-password', [
  authenticate,
  authorize('admin'),
  param('id').isInt().withMessage('Geçersiz kullanıcı ID'),
  body('newPassword').isLength({ min: 6 }).withMessage('Şifre en az 6 karakter olmalıdır'),
  handleValidation
], async (req, res, next) => {
  try {
    const userId = req.params.id;
    const { newPassword } = req.body;

    const user = db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Kullanıcı bulunamadı'
      });
    }

    // Hash the new password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    // Update password
    db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hashedPassword, userId);

    res.json({
      success: true,
      message: `${user.name} kullanıcısının şifresi başarıyla sıfırlandı`
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   DELETE /api/users/:id
 * @desc    Delete user (admin only)
 * @access  Private/Admin
 */
router.delete('/:id', [
  authenticate,
  authorize('admin'),
  param('id').isInt().withMessage('Geçersiz kullanıcı ID'),
  handleValidation
], (req, res, next) => {
  try {
    const userId = req.params.id;

    // Prevent self-deletion
    if (parseInt(userId) === req.user.id) {
      return res.status(400).json({
        success: false,
        message: 'Kendi hesabınızı silemezsiniz'
      });
    }

    const user = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Kullanıcı bulunamadı'
      });
    }

    db.prepare('DELETE FROM users WHERE id = ?').run(userId);

    res.json({
      success: true,
      message: 'Kullanıcı başarıyla silindi'
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/users/teachers/list
 * @desc    Get list of teachers (for dropdowns)
 * @access  Private
 */
router.get('/teachers/list', authenticate, (req, res, next) => {
  try {
    const teachers = db.prepare(`
      SELECT id, name, email
      FROM users 
      WHERE role = 'teacher' AND status = 'active'
      ORDER BY name
    `).all();

    res.json({
      success: true,
      data: teachers.map(t => ({
        id: String(t.id),
        name: t.name,
        email: t.email
      }))
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/users/students/list
 * @desc    Get list of students (for dropdowns)
 * @access  Private
 */
router.get('/students/list', authenticate, (req, res, next) => {
  try {
    const students = db.prepare(`
      SELECT id, name, email
      FROM users 
      WHERE role = 'student' AND status = 'active'
      ORDER BY name
    `).all();

    res.json({
      success: true,
      data: students.map(s => ({
        id: String(s.id),
        name: s.name,
        email: s.email
      }))
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
