import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IMessage {
  speaker: 'gemini' | 'openai';
  content: string;
  turnNumber: number;
  createdAt: Date;
}

export interface ISummary {
  speaker: 'gemini' | 'openai';
  content: string;
}

export interface IDiscussion extends Document {
  topic: string;
  rounds: number;
  status: 'pending' | 'streaming' | 'completed' | 'error';
  messages: IMessage[];
  summaries: ISummary[];
  createdAt: Date;
  completedAt: Date | null;
  error: string | null;
}

const MessageSchema = new Schema<IMessage>({
  speaker: { type: String, enum: ['gemini', 'openai'], required: true },
  content: { type: String, required: true },
  turnNumber: { type: Number, required: true },
  createdAt: { type: Date, default: Date.now },
});

const SummarySchema = new Schema<ISummary>({
  speaker: { type: String, enum: ['gemini', 'openai'], required: true },
  content: { type: String, required: true },
});

const DiscussionSchema = new Schema<IDiscussion>({
  topic: { type: String, required: true, maxlength: 500 },
  rounds: { type: Number, required: true, min: 1, max: 10 },
  status: {
    type: String,
    enum: ['pending', 'streaming', 'completed', 'error'],
    default: 'pending',
  },
  messages: [MessageSchema],
  summaries: { type: [SummarySchema], default: [] },
  createdAt: { type: Date, default: Date.now },
  completedAt: { type: Date, default: null },
  error: { type: String, default: null },
});

DiscussionSchema.index({ createdAt: -1 });
DiscussionSchema.index({ status: 1 });

export const Discussion: Model<IDiscussion> =
  mongoose.models.Discussion || mongoose.model<IDiscussion>('Discussion', DiscussionSchema);
