import { Injectable } from '@nestjs/common';
import { Observable, Subject } from 'rxjs';
import { filter, map } from 'rxjs/operators';

export interface InboxRealtimeEvent {
  type: 'message.created' | 'conversation.updated' | 'ticket.issued';
  conversationId: string;
  payload: Record<string, unknown>;
}

@Injectable()
export class RealtimeService {
  private readonly events$ = new Subject<InboxRealtimeEvent>();

  emit(event: InboxRealtimeEvent): void {
    this.events$.next(event);
  }

  stream(): Observable<{ data: InboxRealtimeEvent }> {
    return this.events$.asObservable().pipe(map((data) => ({ data })));
  }

  /**
   * Stream estrictamente aislado para una sola conversación del Chat Web Oficial (cero IDOR).
   */
  streamForConversation(conversationId: string): Observable<{ data: InboxRealtimeEvent }> {
    return this.events$.asObservable().pipe(
      filter((ev) => ev.conversationId === conversationId),
      map((data) => ({ data })),
    );
  }
}
