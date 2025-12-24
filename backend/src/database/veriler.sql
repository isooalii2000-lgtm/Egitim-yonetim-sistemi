-- Users
INSERT INTO users (name, email, password, role, status, avatar)
VALUES (
        'System Admin',
        'admin@lms.com',
        '$2a$10$YH/2Q5VxJQYoHxTv1TfCNuXiIBVqKMJWNM4Qnzj5.VZH5aFWqC4Ky',
        'admin',
        'active',
        'https://ui-avatars.com/api/?name=Admin&background=0D8ABC&color=fff'
    ),
    (
        'John Teacher',
        'teacher@lms.com',
        '$2a$10$YH/2Q5VxJQYoHxTv1TfCNuXiIBVqKMJWNM4Qnzj5.VZH5aFWqC4Ky',
        'teacher',
        'active',
        'https://ui-avatars.com/api/?name=Teacher&background=random'
    ),
    (
        'Alice Student',
        'student@lms.com',
        '$2a$10$YH/2Q5VxJQYoHxTv1TfCNuXiIBVqKMJWNM4Qnzj5.VZH5aFWqC4Ky',
        'student',
        'active',
        'https://ui-avatars.com/api/?name=Student&background=random'
    );