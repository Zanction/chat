import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Discussion } from '@/lib/models/Discussion';

export async function GET() {
  try {
    await connectDB();

    const discussions = await Discussion.find({})
      .select('topic status rounds createdAt')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    return NextResponse.json({ discussions });
  } catch (error) {
    console.error('GET /api/discussions error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch discussions' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { topic, rounds } = body;

    // Validation
    if (!topic || typeof topic !== 'string') {
      return NextResponse.json(
        { error: 'Topic is required and must be a string' },
        { status: 400 }
      );
    }

    if (topic.length > 500) {
      return NextResponse.json(
        { error: 'Topic must not exceed 500 characters' },
        { status: 400 }
      );
    }

    if (!rounds || typeof rounds !== 'number') {
      return NextResponse.json(
        { error: 'Rounds is required and must be a number' },
        { status: 400 }
      );
    }

    if (rounds < 1 || rounds > 10) {
      return NextResponse.json(
        { error: 'Rounds must be between 1 and 10' },
        { status: 400 }
      );
    }

    await connectDB();

    const discussion = await Discussion.create({
      topic,
      rounds,
      status: 'pending',
      messages: [],
    });

    return NextResponse.json(
      { discussion },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/discussions error:', error);
    return NextResponse.json(
      { error: 'Failed to create discussion' },
      { status: 500 }
    );
  }
}
