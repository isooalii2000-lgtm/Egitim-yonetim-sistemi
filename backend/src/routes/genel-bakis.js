const express = require('express');
const db = require('../database/baglanti');
const { authenticate } = require('../middleware/kimlik-dogrulama.ortakatman');

const router = express.Router();

/**
 * @route   GET /api/overview/stats
 * @desc    Get dashboard statistics based on user role
 * @access  Private
 */
router.get('/stats', authenticate, (req, res, next) => {
  try {
    const user = req.user;
    let stats = {};

    // Common stats for all roles (admin gets everything)
    const totalUsers = db.prepare('SELECT COUNT(*) as count FROM users').get();
    const totalStudents = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'student'").get();
    const totalTeachers = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'teacher'").get();
    const totalAdmins = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'admin'").get();
    const activeCourses = db.prepare("SELECT COUNT(*) as count FROM courses WHERE status = 'active'").get();
    const pendingAssignments = db.prepare(`
      SELECT COUNT(*) as count FROM assignment_submissions WHERE status = 'pending' OR status = 'submitted'
    `).get();
    const avgGrade = db.prepare(`
      SELECT AVG(CAST(score AS FLOAT) / max_score * 100) as avg FROM grades
    `).get();
    const upcomingExams = db.prepare(`
      SELECT COUNT(*) as count FROM exams WHERE status IN ('upcoming', 'active')
    `).get();

    stats = {
      totalUsers: totalUsers.count,
      totalStudents: totalStudents.count,
      totalTeachers: totalTeachers.count,
      totalAdmins: totalAdmins.count,
      activeCourses: activeCourses.count,
      pendingAssignments: pendingAssignments.count,
      averageGrade: avgGrade.avg || 0,
      upcomingExams: upcomingExams.count
    };

    // Add role-specific stats
    if (user.role === 'teacher') {
      const myCourses = db.prepare('SELECT COUNT(*) as count FROM courses WHERE teacher_id = ?').get(user.id);
      const myStudents = db.prepare(`
        SELECT COUNT(DISTINCT e.student_id) as count 
        FROM enrollments e
        JOIN courses c ON e.course_id = c.id
        WHERE c.teacher_id = ? AND e.status = 'active'
      `).get(user.id);
      const pendingReviews = db.prepare(`
        SELECT COUNT(*) as count 
        FROM assignment_submissions s
        JOIN assignments a ON s.assignment_id = a.id
        JOIN courses c ON a.course_id = c.id
        WHERE c.teacher_id = ? AND s.status = 'submitted'
      `).get(user.id);
      const weekExams = db.prepare(`
        SELECT COUNT(*) as count 
        FROM exams e
        JOIN courses c ON e.course_id = c.id
        WHERE c.teacher_id = ? AND e.exam_date BETWEEN DATE('now') AND DATE('now', '+7 days')
      `).get(user.id);

      stats.myCourses = myCourses.count;
      stats.myStudents = myStudents.count;
      stats.pendingReviews = pendingReviews.count;
      stats.weekExams = weekExams.count;
    }

    if (user.role === 'student') {
      const enrolledCourses = db.prepare(`
        SELECT COUNT(*) as count FROM enrollments WHERE student_id = ? AND status = 'active'
      `).get(user.id);
      const myPendingAssignments = db.prepare(`
        SELECT COUNT(*) as count 
        FROM assignments a
        JOIN enrollments e ON a.course_id = e.course_id
        LEFT JOIN assignment_submissions s ON a.id = s.assignment_id AND s.student_id = ?
        WHERE e.student_id = ? AND e.status = 'active' AND (s.id IS NULL OR s.status = 'pending')
      `).get(user.id, user.id);
      const myAvgGrade = db.prepare(`
        SELECT AVG(CAST(score AS FLOAT) / max_score * 100) as avg FROM grades WHERE student_id = ?
      `).get(user.id);
      const myUpcomingExams = db.prepare(`
        SELECT COUNT(*) as count 
        FROM exams ex
        JOIN enrollments e ON ex.course_id = e.course_id
        WHERE e.student_id = ? AND e.status = 'active' AND ex.status IN ('upcoming', 'active')
      `).get(user.id);

      stats.enrolledCourses = enrolledCourses.count;
      stats.myPendingAssignments = myPendingAssignments.count;
      stats.myAverageGrade = myAvgGrade.avg || 0;
      stats.myUpcomingExams = myUpcomingExams.count;
    }

    res.json({
      success: true,
      data: { stats }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/overview/activities
 * @desc    Get recent activities
 * @access  Private
 */
router.get('/activities', authenticate, (req, res, next) => {
  try {
    const user = req.user;

    // Get recent content/announcements
    let activities = [];

    if (user.role === 'student') {
      activities = db.prepare(`
        SELECT 
          cc.title as action,
          c.title as course,
          cc.created_at as time,
          cc.type
        FROM course_content cc
        JOIN courses c ON cc.course_id = c.id
        JOIN enrollments e ON c.id = e.course_id
        WHERE e.student_id = ? AND e.status = 'active'
        ORDER BY cc.created_at DESC
        LIMIT 5
      `).all(user.id);
    } else if (user.role === 'teacher') {
      activities = db.prepare(`
        SELECT 
          cc.title as action,
          c.title as course,
          cc.created_at as time,
          cc.type
        FROM course_content cc
        JOIN courses c ON cc.course_id = c.id
        WHERE c.teacher_id = ?
        ORDER BY cc.created_at DESC
        LIMIT 5
      `).all(user.id);
    } else {
      activities = db.prepare(`
        SELECT 
          cc.title as action,
          c.title as course,
          cc.created_at as time,
          cc.type
        FROM course_content cc
        JOIN courses c ON cc.course_id = c.id
        ORDER BY cc.created_at DESC
        LIMIT 5
      `).all();
    }

    const formattedActivities = activities.map(a => {
      const date = new Date(a.time);
      const formattedTime = date.toLocaleString('tr-TR', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });

      let actionText = a.action;
      if (a.type === 'announcement') {
        actionText = `Yeni duyuru: ${a.action}`;
      } else if (a.type === 'video') {
        actionText = `Yeni video eklendi: ${a.action}`;
      } else {
        actionText = `İçerik güncellendi: ${a.action}`;
      }

      return {
        action: actionText,
        course: a.course,
        time: formattedTime
      };
    });

    res.json({
      success: true,
      data: { activities: formattedActivities }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/overview/events
 * @desc    Get upcoming events (exams, assignment deadlines)
 * @access  Private
 */
router.get('/events', authenticate, (req, res, next) => {
  try {
    const user = req.user;
    let events = [];

    // Get upcoming exams
    let examSql = `
      SELECT 
        e.title,
        e.exam_date as date,
        'exam' as type
      FROM exams e
      JOIN courses c ON e.course_id = c.id
    `;

    // Get upcoming assignment deadlines
    let assignmentSql = `
      SELECT 
        a.title,
        a.due_date as date,
        'assignment' as type
      FROM assignments a
      JOIN courses c ON a.course_id = c.id
    `;

    if (user.role === 'student') {
      examSql += ` JOIN enrollments en ON c.id = en.course_id WHERE en.student_id = ${user.id} AND en.status = 'active'`;
      assignmentSql += ` JOIN enrollments en ON c.id = en.course_id WHERE en.student_id = ${user.id} AND en.status = 'active'`;
    } else if (user.role === 'teacher') {
      examSql += ` WHERE c.teacher_id = ${user.id}`;
      assignmentSql += ` WHERE c.teacher_id = ${user.id}`;
    }

    examSql += ` AND e.exam_date >= DATE('now') ORDER BY e.exam_date ASC LIMIT 4`;
    assignmentSql += ` AND a.due_date >= DATE('now') ORDER BY a.due_date ASC LIMIT 4`;

    const exams = db.prepare(examSql).all();
    const assignments = db.prepare(assignmentSql).all();

    // Combine and sort
    const allEvents = [...exams, ...assignments]
      .sort((a, b) => new Date(a.date) - new Date(b.date))
      .slice(0, 4);

    const formattedEvents = allEvents.map(event => {
      const date = new Date(event.date);
      const dateStr = date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
      const timeStr = date.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

      return {
        title: event.type === 'exam' ? `Sınav: ${event.title}` : `Teslim: ${event.title}`,
        date: dateStr,
        time: timeStr
      };
    });

    res.json({
      success: true,
      data: { events: formattedEvents }
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
