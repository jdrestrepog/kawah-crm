import { describe, expect, it } from 'vitest';
import { taskFormSchema } from './task-schema';

const base = { title: 'Llamar a Ana', due_date: '2026-12-08', due_time: '', assigned_to: '11111111-1111-4111-8111-111111111111', notes: '' };

describe('taskFormSchema', () => {
  it('hora opcional', () => {
    expect(taskFormSchema.parse(base).due_time).toBeNull();
    expect(taskFormSchema.parse({ ...base, due_time: '09:30' }).due_time).toBe('09:30');
  });
  it('exige título y fecha', () => {
    const r = taskFormSchema.safeParse({ ...base, title: '', due_date: '' });
    expect(r.error?.issues.map((i) => i.message)).toEqual(['Escribe la tarea', 'Elige una fecha']);
  });
});
