"""Alert service: mark read, unread count."""

export class AlertService {
  constructor(pgRepo) {
    this.pg = pgRepo;
  }

  async getUnreadAlerts(userId) {
    return await this.pg.getUnreadAlertsForUser(userId);
  }

  async markRead(alertId) {
    await this.pg.markAlertRead(alertId);
  }
}