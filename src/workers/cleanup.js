import { CronJob } from 'cron';

export function startCleanup(purgeDeleted, {
  schedule = process.env.CLEANUP_CRON || '0 3 * * *', start = true, logger = console.log,
} = {}) {
  return CronJob.from({
    cronTime: schedule,
    start,
    waitForCompletion: true,
    async onTick() {
      const count = await purgeDeleted();
      if (count) logger(`Удалено помеченных записей: ${count}`);
    },
    errorHandler(error) {
      console.error('Ошибка очистки базы:', error.name);
    },
  });
}
