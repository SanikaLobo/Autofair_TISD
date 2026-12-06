const mongoose = require('mongoose');

const statusLogSchema = new mongoose.Schema({
  complaintId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
  },
  targetType: {
    type: String,
    enum: ['complaint', 'sos'],
    default: 'complaint',
  },
  changedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  fromStatus: { type: String, required: true },
  toStatus: { type: String, required: true },
  notes: { type: String },
}, {
  timestamps: true,
});

statusLogSchema.index({ complaintId: 1 });

const auditLogSchema = new mongoose.Schema({
  action: { type: String, required: true },
  performedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  targetId: { type: mongoose.Schema.Types.ObjectId },
  targetType: { type: String },
  details: { type: mongoose.Schema.Types.Mixed },
}, {
  timestamps: true,
});

auditLogSchema.index({ performedBy: 1 });
auditLogSchema.index({ createdAt: -1 });

const whatsappShareLogSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  complaintId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Complaint',
  },
  sosId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'SosAlert',
  },
  type: {
    type: String,
    enum: ['complaint', 'sos', 'fare_report'],
    required: true,
  },
}, {
  timestamps: true,
});

module.exports = {
  StatusLog: mongoose.model('StatusLog', statusLogSchema),
  AuditLog: mongoose.model('AuditLog', auditLogSchema),
  WhatsappShareLog: mongoose.model('WhatsappShareLog', whatsappShareLogSchema),
};
