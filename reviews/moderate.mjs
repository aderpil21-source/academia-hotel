import { openReviews } from './store.mjs';

const [action, id] = process.argv.slice(2);
if (action !== 'list' && (!['approve', 'reject'].includes(action) || !id)) {
  console.error('Usage: node reviews/moderate.mjs list | approve ID | reject ID');
  process.exitCode = 2;
} else {
  const store = openReviews(process.env.REVIEWS_DB ?? './reviews.sqlite');
  try {
    if (action === 'list') console.log(JSON.stringify(store.pending(), null, 2));
    else if (!store.moderate(id, action === 'approve' ? 'approved' : 'rejected', process.env.REVIEWS_MODERATOR ?? 'server-operator')) {
      console.error('Pending review not found');
      process.exitCode = 1;
    }
  } finally {
    store.close();
  }
}
