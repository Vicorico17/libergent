-- Operator only. Run after pausing sends and draining in-flight work.
-- Match one stored outbound receipt to one reservation. Never contact a provider.
with matched as (
  select a.idempotency_key, m.message_id, m.raw->>'deliveryStatus' as delivery,
         count(*) over (partition by a.idempotency_key) as matches
  from public.deal_send_attempts a join public.whatsapp_messages m
    on m.raw->>'attemptKey' = a.idempotency_key::text
  where a.status in ('unknown','pending') and a.created_at < now() - interval '2 minutes'
    and m.direction='outbound' and m.channel='whatsapp'
    and m.raw->>'userId'=a.user_id::text and m.to_number=a.seller_phone and m.text=a.message
    and coalesce(m.raw#>>'{listing,url}','')=a.listing_url
    and m.raw->>'deliveryStatus' in ('queued','sent','delivered')
    and btrim(m.message_id) <> ''
    and m.message_id=btrim(coalesce(m.raw#>>'{bridge,messageId}',m.raw#>>'{bridge,result,messageId}'))
    and (a.provider_message_id='' or a.provider_message_id=m.message_id)
)
update public.deal_send_attempts a set status='accepted', history_saved=true,
  provider_message_id=m.message_id, delivery_status=m.delivery, updated_at=now(), error=''
from matched m where m.matches=1 and a.idempotency_key=m.idempotency_key
  and a.status in ('unknown','pending')
returning a.idempotency_key;
