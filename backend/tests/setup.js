import { beforeEach } from 'vitest';
import '../src/app.js'; // бүх store өөрийгөө бүртгүүлсний дараа resetAll ажиллана
import { resetAll } from '../src/store/registry.js';

beforeEach(() => resetAll());
