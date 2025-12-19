import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { Discussion } from '@/lib/models/Discussion';
import mongoose from 'mongoose';

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

export async function GET(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const { id } = await params;

    // Validate MongoDB ObjectId format
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { error: 'Invalid discussion ID format' },
        { status: 400 }
      );
    }

    await connectDB();

    const discussion = await Discussion.findById(id).lean();

    if (!discussion) {
      return NextResponse.json(
        { error: 'Discussion not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ discussion });
  } catch (error) {
    console.error('GET /api/discussions/[id] error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch discussion' },
      { status: 500 }
    );
  }
}
