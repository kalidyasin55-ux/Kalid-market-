import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminSupabase } from '@/lib/supabase/admin';

export async function POST(req: NextRequest) {
  try {
    const supabase = await createServerSupabase();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: actorProfile } = await supabase
      .from('profiles')
      .select('role, is_suspended')
      .eq('id', user.id)
      .single();

    if (!actorProfile || actorProfile.is_suspended || !['moderator', 'admin', 'super_admin'].includes(actorProfile.role)) {
      return NextResponse.json({ error: 'Forbidden: Insufficient admin privileges' }, { status: 403 });
    }

    const adminDb = createAdminSupabase();
    const body = await req.json();
    const { action, payload } = body;

    if (action === 'intervene_chat') {
      const { conversation_id, content } = payload;
      await adminDb
        .from('conversations')
        .update({ admin_intervened: true, status: 'flagged', last_message_at: new Date().toISOString() })
        .eq('id', conversation_id);

      const { error: msgErr } = await adminDb.from('messages').insert({
        conversation_id,
        sender_id: user.id,
        sender_role: 'admin',
        content: `[ADMIN INTERVENTION]: ${content}`,
        is_admin_intervention: true,
      });

      if (msgErr) throw msgErr;

      await adminDb.from('audit_logs').insert({
        actor_id: user.id,
        actor_role: actorProfile.role,
        action: 'ADMIN_CHAT_INTERVENTION',
        target_table: 'conversations',
        target_id: conversation_id,
        metadata: { content },
      });

      return NextResponse.json({ success: true });
    }

    if (action === 'update_user_role') {
      if (actorProfile.role !== 'super_admin') {
        return NextResponse.json({ error: 'Only Super Admins can modify user roles' }, { status: 403 });
      }
      const { target_user_id, role, is_suspended, is_verified, permissions } = payload;
      const { error } = await adminDb
        .from('profiles')
        .update({ role, is_suspended, is_verified, permissions })
        .eq('id', target_user_id);

      if (error) throw error;

      await adminDb.from('audit_logs').insert({
        actor_id: user.id,
        actor_role: actorProfile.role,
        action: 'UPDATE_USER_ROLE_PERMISSIONS',
        target_table: 'profiles',
        target_id: target_user_id,
        metadata: { role, is_suspended, is_verified, permissions },
      });

      return NextResponse.json({ success: true });
    }

    if (action === 'resolve_dispute') {
      const { dispute_id, order_id, decision, resolution_notes, ai_summary } = payload;
      const { error } = await adminDb
        .from('disputes')
        .update({
          status: decision,
          resolution_notes,
          ai_summary,
          resolved_by: user.id,
          updated_at: new Date().toISOString(),
        })
        .eq('id', dispute_id);

      if (error) throw error;

      if (decision === 'resolved_seller') {
        await supabase.rpc('release_escrow_order', { p_order_id: order_id });
      } else if (decision === 'resolved_buyer') {
        await adminDb.from('orders').update({ status: 'refunded' }).eq('id', order_id);
      }

      await adminDb.from('audit_logs').insert({
        actor_id: user.id,
        actor_role: actorProfile.role,
        action: 'RESOLVE_DISPUTE',
        target_table: 'disputes',
        target_id: dispute_id,
        metadata: { decision, resolution_notes },
      });

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Invalid admin action' }, { status: 400 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Admin action failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
