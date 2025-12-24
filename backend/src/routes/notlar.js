const express = require('express');
const { param, query } = require('express-validator');
const db = require('../database/baglanti');
const { authenticate, authorize } = require('../middleware/kimlik-dogrulama.ortakatman');
const { handleValidation } = require('../middleware/dogrulama.ortakatman');

const router = express.Router();

/**
 * @route   GET /api/grades
 * @desc    Get grades (filtered by role)
 * @access  Private
 */
router.get('/', [
  authenticate,
  query('courseId').optional().isInt().withMessage('Geçersiz ders ID'),
  query('studentId').optional().isInt().withMessage('Geçersiz öğrenci ID'),
  query('type').optional().isIn(['assignment', 'exam', 'project', 'attendance']).withMessage('Geçersiz tür'),
  handleValidation
], (req, res, next) => {
  try {
    const { courseId, studentId, type } = req.query;
    const user = req.user;

    let sql = `
      SELECT 
        g.id,
        g.student_id,
        u.name as student_name,
        g.course_id,
        c.title as course_name,
        g.type,
        g.reference_id,
        g.title,
        g.score,
        g.max_score,
        g.graded_date
      FROM grades g
      JOIN users u ON g.student_id = u.id
      JOIN courses c ON g.course_id = c.id
      WHERE 1=1
    `;
    const params = [];

    // Filter by role
    if (user.role === 'student') {
      sql += ' AND g.student_id = ?';
      params.push(user.id);
    } else if (user.role === 'teacher') {
      sql += ' AND c.teacher_id = ?';
      params.push(user.id);
    }

    if (courseId) {
      sql += ' AND g.course_id = ?';
      params.push(courseId);
    }

    if (studentId && user.role !== 'student') {
      sql += ' AND g.student_id = ?';
      params.push(studentId);
    }

    if (type) {
      sql += ' AND g.type = ?';
      params.push(type);
    }

    sql += ' ORDER BY g.graded_date DESC';

    const grades = db.prepare(sql).all(...params);

    res.json({
      success: true,
      data: grades.map(grade => ({
        id: String(grade.id),
        studentId: String(grade.student_id),
        studentName: grade.student_name,
        courseId: String(grade.course_id),
        courseName: grade.course_name,
        type: grade.type,
        title: grade.title,
        score: grade.score,
        maxScore: grade.max_score,
        date: grade.graded_date
      }))
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/grades/summary
 * @desc    Get grade summary for student
 * @access  Private
 */
router.get('/summary', authenticate, (req, res, next) => {
  try {
    const user = req.user;
    const studentId = user.role === 'student' ? user.id : req.query.studentId;

    if (!studentId) {
      return res.status(400).json({
        success: false,
        message: 'Öğrenci ID gerekli'
      });
    }

    // Get overall stats
    const overallStats = db.prepare(`
      SELECT 
        COUNT(*) as total_grades,
        AVG(CAST(score AS FLOAT) / max_score * 100) as average,
        MAX(CAST(score AS FLOAT) / max_score * 100) as highest
      FROM grades
      WHERE student_id = ?
    `).get(studentId);

    // Get course-wise grades
    const courseGrades = db.prepare(`
      SELECT 
        c.id as course_id,
        c.title as course_name,
        COUNT(g.id) as grade_count,
        AVG(CAST(g.score AS FLOAT) / g.max_score * 100) as average
      FROM enrollments e
      JOIN courses c ON e.course_id = c.id
      LEFT JOIN grades g ON g.course_id = c.id AND g.student_id = e.student_id
      WHERE e.student_id = ? AND e.status = 'active'
      GROUP BY c.id
    `).all(studentId);

    res.json({
      success: true,
      data: {
        overall: {
          totalGrades: overallStats.total_grades || 0,
          average: Math.round(overallStats.average || 0),
          highest: Math.round(overallStats.highest || 0)
        },
        courses: courseGrades.map(cg => ({
          courseId: String(cg.course_id),
          courseName: cg.course_name,
          gradeCount: cg.grade_count,
          average: Math.round(cg.average || 0)
        }))
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/grades/course/:courseId
 * @desc    Get all grades for a course
 * @access  Private/Admin/Teacher
 */
router.get('/course/:courseId', [
  authenticate,
  authorize('admin', 'teacher'),
  param('courseId').isInt().withMessage('Geçersiz ders ID'),
  handleValidation
], (req, res, next) => {
  try {
    const courseId = req.params.courseId;
    const user = req.user;

    // Verify access
    if (user.role === 'teacher') {
      const course = db.prepare('SELECT teacher_id FROM courses WHERE id = ?').get(courseId);
      if (!course || course.teacher_id !== user.id) {
        return res.status(403).json({
          success: false,
          message: 'Bu dersin notlarına erişim yetkiniz yok'
        });
      }
    }

    // Get all students in course with their grades
    const students = db.prepare(`
      SELECT 
        u.id as student_id,
        u.name as student_name,
        u.email
      FROM enrollments e
      JOIN users u ON e.student_id = u.id
      WHERE e.course_id = ? AND e.status = 'active'
      ORDER BY u.name
    `).all(courseId);

    const studentGrades = students.map(student => {
      const grades = db.prepare(`
        SELECT id, type, title, score, max_score, graded_date
        FROM grades
        WHERE student_id = ? AND course_id = ?
        ORDER BY graded_date DESC
      `).all(student.student_id, courseId);

      const totalScore = grades.reduce((sum, g) => sum + g.score, 0);
      const totalMax = grades.reduce((sum, g) => sum + g.max_score, 0);
      const average = totalMax > 0 ? Math.round((totalScore / totalMax) * 100) : 0;

      return {
        studentId: String(student.student_id),
        studentName: student.student_name,
        email: student.email,
        grades: grades.map(g => ({
          id: String(g.id),
          type: g.type,
          title: g.title,
          score: g.score,
          maxScore: g.max_score,
          date: g.graded_date
        })),
        average
      };
    });

    res.json({
      success: true,
      data: studentGrades
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
