const prisma = require('../prisma');

const VALID_STATUSES = ['BACKLOG', 'TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'];
const VALID_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

async function list({ status, priority, team, assignee } = {}) {
  const where = {};
  if (status) where.status = status;
  if (priority) where.priority = priority;
  if (team) where.teamTag = team;
  if (assignee) where.assignee = assignee;

  return prisma.ticket.findMany({
    where,
    orderBy: [{ status: 'asc' }],
    include: { _count: { select: { children: true, comments: true } } },
  });
}

async function create({ title, description, status, priority, assignee, teamTag, parentId }) {
  return prisma.ticket.create({
    data: {
      title,
      description: description || null,
      status: VALID_STATUSES.includes(status) ? status : 'BACKLOG',
      priority: VALID_PRIORITIES.includes(priority) ? priority : 'MEDIUM',
      assignee: assignee || null,
      teamTag: teamTag || null,
      parentId: parentId || null,
    },
  });
}

async function getById(id) {
  return prisma.ticket.findUnique({
    where: { id },
    include: {
      parent: { select: { id: true, title: true } },
      children: true,
      comments: { orderBy: { createdAt: 'asc' } },
    },
  });
}

async function update(id, data) {
  const allowed = ['title', 'description', 'status', 'priority', 'assignee', 'teamTag', 'parentId'];
  const safeData = {};
  for (const key of allowed) {
    if (key in data) safeData[key] = data[key];
  }
  return prisma.ticket.update({ where: { id }, data: safeData });
}

async function remove(id) {
  return prisma.ticket.delete({ where: { id } });
}

module.exports = { list, create, getById, update, remove };
