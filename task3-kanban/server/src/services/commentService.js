const prisma = require('../prisma');

async function listByTicket(ticketId) {
  return prisma.comment.findMany({
    where: { ticketId },
    orderBy: { createdAt: 'asc' },
  });
}

async function create(ticketId, { body, author }) {
  return prisma.comment.create({
    data: { body, author: author || 'anonymous', ticketId },
  });
}

module.exports = { listByTicket, create };
