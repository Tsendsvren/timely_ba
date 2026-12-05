
import { registerStore } from './registry.js';

let commitments = new Map();
let seq = 0;

// Тест бүрийн өмнө санах ойн өгөгдлийг цэвэрлэх
registerStore(() => {
  commitments = new Map();
  seq = 0;
});

export const nextCommitmentId = () =>
  `C${String(++seq).padStart(2, '0')}`;

export const listCommitmentsByUser = (userId) =>
  [...commitments.values()].filter(
    (commitment) => commitment.userId === userId
  );

export const insertCommitment = (commitment) => {
  commitments.set(commitment.id, commitment);
  return commitment;
};

export const countCommitments = () => commitments.size;
