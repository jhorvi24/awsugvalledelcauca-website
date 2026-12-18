import type { APIRoute } from 'astro';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export type QuizQuestion = {
  id: string;
  question: string;
  options: string[];
  answer: number;
  explanation: string;
  service: string;
  level: number;
  tags: string[];
};

export function loadQuiz(): QuizQuestion[] {
  try {
    return JSON.parse(readFileSync(join(process.cwd(), 'src/data/quiz.json'), 'utf8')) as QuizQuestion[];
  } catch {
    return [];
  }
}

/** Banco de preguntas del reto diario y del modo arcade (se descarga solo en esas vistas). */
export const GET: APIRoute = () =>
  new Response(JSON.stringify(loadQuiz()), { headers: { 'Content-Type': 'application/json' } });
