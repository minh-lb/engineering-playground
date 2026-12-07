import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { ChatAccess, ChatErrorFilter, ChatRateLimit } from './chat-access.js';
import type { ChatRequest } from './chat-access.js';
import { ChatService } from './chat.service.js';
import {
  chatBody,
  chatId,
  chatInt,
  chatText,
  cursor,
  invalid,
  userIds,
} from './chat-types.js';
import { ChatRealtime } from './realtime-provider.js';

const size = (value: unknown) => chatInt(value, 30, 50);
const pageNumber = (value: unknown) => chatInt(value, 1, 1_000_000);

@UseGuards(ChatAccess)
@UseFilters(ChatErrorFilter)
@Controller('api/chat')
export class ChatController {
  constructor(
    private readonly chat: ChatService,
    private readonly rate: ChatRateLimit,
    private readonly realtime: ChatRealtime,
  ) {}

  @Get('users')
  users(
    @Req() req: ChatRequest,
    @Query('q') query: unknown,
    @Query('page') page: unknown,
    @Query('pageSize') pageSize: unknown,
  ) {
    if (
      query !== undefined &&
      (typeof query !== 'string' || query.length > 100 || query.includes('\0'))
    )
      invalid();
    return this.chat.users(
      req.chatUserId,
      query?.trim() ?? '',
      pageNumber(page),
      size(pageSize),
    );
  }

  @Get('conversations')
  conversations(
    @Req() req: ChatRequest,
    @Query('page') page: unknown,
    @Query('pageSize') pageSize: unknown,
  ) {
    return this.chat.list(req.chatUserId, pageNumber(page), size(pageSize));
  }

  @Post('conversations')
  @HttpCode(200)
  create(@Req() req: ChatRequest, @Body() value: unknown) {
    this.rate.consume(req.chatUserId, 'manage');
    switch (chatBody(value, 'type', 'userId', 'name', 'memberIds').type) {
      case 'DIRECT': {
        const body = chatBody(value, 'type', 'userId');
        return this.chat.direct(req.chatUserId, chatId(body.userId));
      }
      case 'GROUP': {
        const body = chatBody(value, 'type', 'name', 'memberIds');
        return this.chat.createGroup(
          req.chatUserId,
          chatText(body.name, 100),
          userIds(body.memberIds, 100),
        );
      }
      default:
        return invalid();
    }
  }

  @Get('conversations/:id')
  detail(@Req() req: ChatRequest, @Param('id') id: string) {
    return this.chat.detail(req.chatUserId, chatId(id));
  }

  @Patch('conversations/:id')
  rename(
    @Req() req: ChatRequest,
    @Param('id') id: string,
    @Body() value: unknown,
  ) {
    this.rate.consume(req.chatUserId, 'manage');
    return this.chat.rename(
      req.chatUserId,
      chatId(id),
      chatText(chatBody(value, 'name').name, 100),
    );
  }

  @Get('conversations/:id/members')
  members(@Req() req: ChatRequest, @Param('id') id: string) {
    return this.chat.members(req.chatUserId, chatId(id));
  }

  @Post('conversations/:id/members')
  @HttpCode(200)
  add(
    @Req() req: ChatRequest,
    @Param('id') id: string,
    @Body() value: unknown,
  ) {
    this.rate.consume(req.chatUserId, 'manage');
    return this.chat.add(
      req.chatUserId,
      chatId(id),
      userIds(chatBody(value, 'userIds').userIds, 100),
    );
  }

  @Delete('conversations/:id/members/:userId')
  @HttpCode(204)
  remove(
    @Req() req: ChatRequest,
    @Param('id') id: string,
    @Param('userId') target: string,
  ) {
    this.rate.consume(req.chatUserId, 'manage');
    return this.chat.remove(req.chatUserId, chatId(id), chatId(target));
  }

  @Post('conversations/:id/transfer-ownership')
  @HttpCode(200)
  transfer(
    @Req() req: ChatRequest,
    @Param('id') id: string,
    @Body() value: unknown,
  ) {
    this.rate.consume(req.chatUserId, 'manage');
    return this.chat.transfer(
      req.chatUserId,
      chatId(id),
      chatId(chatBody(value, 'userId').userId),
    );
  }

  @Get('conversations/:id/messages')
  messages(
    @Req() req: ChatRequest,
    @Param('id') id: string,
    @Query('before') before: unknown,
    @Query('limit') limit: unknown,
  ) {
    return this.chat.messages(
      req.chatUserId,
      chatId(id),
      cursor(before),
      size(limit),
    );
  }

  @Post('conversations/:id/messages')
  @HttpCode(200)
  send(
    @Req() req: ChatRequest,
    @Param('id') id: string,
    @Body() value: unknown,
  ) {
    this.rate.consume(req.chatUserId, 'send');
    const body = chatBody(value, 'clientMessageId', 'content');
    return this.chat.send(
      req.chatUserId,
      chatId(id),
      chatId(body.clientMessageId),
      chatText(body.content, 2000),
    );
  }

  @Post('conversations/:id/read')
  @HttpCode(200)
  read(
    @Req() req: ChatRequest,
    @Param('id') id: string,
    @Body() value: unknown,
  ) {
    return this.chat.read(
      req.chatUserId,
      chatId(id),
      chatId(chatBody(value, 'messageId').messageId),
    );
  }

  @Post('realtime/token')
  @HttpCode(200)
  token(@Req() req: ChatRequest) {
    this.rate.consume(req.chatUserId, 'token');
    return this.realtime.issue(req.chatUserId, req.chatSessionToken);
  }
}
