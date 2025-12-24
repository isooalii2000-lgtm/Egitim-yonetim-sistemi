const API_BASE_URL = 'http://localhost:3001/api';

const getToken = (): string | null => {
  return localStorage.getItem('token');
};

async function fetchApi<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<{ success: boolean; data?: T; message?: string; errors?: any[] }> {
  const token = getToken();
  
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });

    const data = await response.json();
    return data;
  } catch (error) {
    return {
      success: false,
      message: 'Sunucuya bağlanılamadı. Lütfen daha sonra tekrar deneyin.',
    };
  }
}

export const authApi = {
  login: async (email: string, password: string) => {
    const result = await fetchApi<{ user: any; token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    
    if (result.success && result.data?.token) {
      localStorage.setItem('token', result.data.token);
    }
    
    return result;
  },

  logout: async () => {
    localStorage.removeItem('token');
    return { success: true };
  },

  getMe: async () => {
    return fetchApi<{ user: any }>('/auth/me');
  },

  updateProfile: async (data: { name?: string; email?: string }) => {
    return fetchApi<{ user: any }>('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
};

export const usersApi = {
  getAll: async (params?: { role?: string; status?: string; search?: string }) => {
    const queryParams = new URLSearchParams();
    if (params?.role && params.role !== 'all') queryParams.append('role', params.role);
    if (params?.status) queryParams.append('status', params.status);
    if (params?.search) queryParams.append('search', params.search);
    
    const queryString = queryParams.toString();
    return fetchApi<any[]>(`/users${queryString ? `?${queryString}` : ''}`);
  },

  getById: async (id: string) => {
    return fetchApi<any>(`/users/${id}`);
  },

  create: async (data: { name: string; email: string; password: string; role?: string }) => {
    return fetchApi<any>('/users', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  update: async (id: string, data: { name?: string; email?: string; role?: string; status?: string }) => {
    return fetchApi<any>(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  toggleStatus: async (id: string) => {
    return fetchApi<{ status: string }>(`/users/${id}/status`, {
      method: 'PATCH',
    });
  },

  resetPassword: async (id: string, newPassword: string) => {
    return fetchApi<void>(`/users/${id}/reset-password`, {
      method: 'PATCH',
      body: JSON.stringify({ newPassword }),
    });
  },

  delete: async (id: string) => {
    return fetchApi<void>(`/users/${id}`, {
      method: 'DELETE',
    });
  },

  getTeachers: async () => {
    return fetchApi<any[]>('/users/teachers/list');
  },

  getStudents: async () => {
    return fetchApi<any[]>('/users/students/list');
  },
};

export const coursesApi = {
  getAll: async (params?: { status?: string }) => {
    const queryParams = new URLSearchParams();
    if (params?.status) queryParams.append('status', params.status);
    
    const queryString = queryParams.toString();
    return fetchApi<any[]>(`/courses${queryString ? `?${queryString}` : ''}`);
  },

  getById: async (id: string) => {
    return fetchApi<any>(`/courses/${id}`);
  },

  create: async (data: { title: string; description?: string; teacherId: number; duration?: string; status?: string }) => {
    return fetchApi<any>('/courses', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  update: async (id: string, data: any) => {
    return fetchApi<any>(`/courses/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  delete: async (id: string) => {
    return fetchApi<void>(`/courses/${id}`, {
      method: 'DELETE',
    });
  },
};

export const enrollmentsApi = {
  getAll: async (params?: { courseId?: string; studentId?: string }) => {
    const queryParams = new URLSearchParams();
    if (params?.courseId) queryParams.append('courseId', params.courseId);
    if (params?.studentId) queryParams.append('studentId', params.studentId);
    
    const queryString = queryParams.toString();
    return fetchApi<any[]>(`/enrollments${queryString ? `?${queryString}` : ''}`);
  },

  create: async (data: { studentId: number; courseId: number }) => {
    return fetchApi<any>('/enrollments', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  delete: async (id: string) => {
    return fetchApi<void>(`/enrollments/${id}`, {
      method: 'DELETE',
    });
  },
};

export const contentApi = {
  getAll: async (params?: { courseId?: string; type?: string }) => {
    const queryParams = new URLSearchParams();
    if (params?.courseId && params.courseId !== 'all') queryParams.append('courseId', params.courseId);
    if (params?.type) queryParams.append('type', params.type);
    
    const queryString = queryParams.toString();
    return fetchApi<any[]>(`/content${queryString ? `?${queryString}` : ''}`);
  },

  create: async (data: { courseId: number; title: string; type: string; content: string }) => {
    return fetchApi<any>('/content', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  delete: async (id: string) => {
    return fetchApi<void>(`/content/${id}`, {
      method: 'DELETE',
    });
  },
};

export const assignmentsApi = {
  getAll: async (params?: { courseId?: string }) => {
    const queryParams = new URLSearchParams();
    if (params?.courseId) queryParams.append('courseId', params.courseId);
    
    const queryString = queryParams.toString();
    return fetchApi<any[]>(`/assignments${queryString ? `?${queryString}` : ''}`);
  },

  create: async (data: { courseId: number; title: string; description?: string; dueDate: string; totalPoints: number }) => {
    return fetchApi<any>('/assignments', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  submit: async (id: string, data: { submissionUrl?: string; submissionNotes?: string }) => {
    return fetchApi<any>(`/assignments/${id}/submit`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getSubmissions: async (id: string) => {
    return fetchApi<any[]>(`/assignments/${id}/submissions`);
  },

  grade: async (id: string, data: { studentId: number; grade: number; feedback?: string }) => {
    return fetchApi<any>(`/assignments/${id}/grade`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  delete: async (id: string) => {
    return fetchApi<void>(`/assignments/${id}`, {
      method: 'DELETE',
    });
  },
};

export const examsApi = {
  getAll: async (params?: { courseId?: string; status?: string }) => {
    const queryParams = new URLSearchParams();
    if (params?.courseId) queryParams.append('courseId', params.courseId);
    if (params?.status) queryParams.append('status', params.status);
    
    const queryString = queryParams.toString();
    return fetchApi<any[]>(`/exams${queryString ? `?${queryString}` : ''}`);
  },

  create: async (data: any) => {
    return fetchApi<any>('/exams', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  update: async (id: string, data: any) => {
    return fetchApi<any>(`/exams/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  start: async (id: string) => {
    return fetchApi<any>(`/exams/${id}/start`, {
      method: 'POST',
    });
  },

  submit: async (id: string, score: number) => {
    return fetchApi<any>(`/exams/${id}/submit`, {
      method: 'POST',
      body: JSON.stringify({ score }),
    });
  },

  getResults: async (id: string) => {
    return fetchApi<any[]>(`/exams/${id}/results`);
  },

  delete: async (id: string) => {
    return fetchApi<void>(`/exams/${id}`, {
      method: 'DELETE',
    });
  },

  getQuestions: async (examId: string) => {
    return fetchApi<any[]>(`/exams/${examId}/questions`);
  },

  addQuestions: async (examId: string, questions: any[]) => {
    return fetchApi<any>(`/exams/${examId}/questions`, {
      method: 'POST',
      body: JSON.stringify({ questions }),
    });
  },

  updateQuestion: async (examId: string, questionId: string, data: any) => {
    return fetchApi<any>(`/exams/${examId}/questions/${questionId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  deleteQuestion: async (examId: string, questionId: string) => {
    return fetchApi<void>(`/exams/${examId}/questions/${questionId}`, {
      method: 'DELETE',
    });
  },
};

export const gradesApi = {
  getAll: async (params?: { courseId?: string; studentId?: string; type?: string }) => {
    const queryParams = new URLSearchParams();
    if (params?.courseId && params.courseId !== 'all') queryParams.append('courseId', params.courseId);
    if (params?.studentId && params.studentId !== 'all') queryParams.append('studentId', params.studentId);
    if (params?.type) queryParams.append('type', params.type);
    
    const queryString = queryParams.toString();
    return fetchApi<any[]>(`/grades${queryString ? `?${queryString}` : ''}`);
  },

  getSummary: async (studentId?: string) => {
    const queryParams = studentId ? `?studentId=${studentId}` : '';
    return fetchApi<any>(`/grades/summary${queryParams}`);
  },

  getCourseGrades: async (courseId: string) => {
    return fetchApi<any[]>(`/grades/course/${courseId}`);
  },
};

export const overviewApi = {
  getStats: async () => {
    return fetchApi<{ stats: any }>('/overview/stats');
  },

  getActivities: async () => {
    return fetchApi<{ activities: any[] }>('/overview/activities');
  },

  getEvents: async () => {
    return fetchApi<{ events: any[] }>('/overview/events');
  },
};

export default {
  auth: authApi,
  users: usersApi,
  courses: coursesApi,
  enrollments: enrollmentsApi,
  content: contentApi,
  assignments: assignmentsApi,
  exams: examsApi,
  grades: gradesApi,
  overview: overviewApi,
};

