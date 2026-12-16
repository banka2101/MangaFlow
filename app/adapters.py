"""Protocol-specific envelopes. Only completed text can reach the translation validator."""

def check_stop(reason):
    if reason in ('length','MAX_TOKENS','max_tokens','incomplete','model_context_window_exceeded'):
        raise ValueError('输出被截断 · Output limit')
    if reason and reason not in ('STOP','stop','completed','end_turn','stop_sequence'):
        raise ValueError('模型未正常结束 · Blocked or incomplete response')

def gemini_text(c):
    check_stop(c.get('finishReason'))
    return ''.join(p.get('text','') for p in c.get('content',{}).get('parts',[]) if not p.get('thought'))

def extract(kind,d):
    if isinstance(d,str):
        return d
    try:
        if kind == 'gemini':
            if d.get('promptFeedback',{}).get('blockReason'):
                raise ValueError('输入被拦截 · Prompt blocked')
            text = gemini_text(d['candidates'][0])
        elif kind == 'anthropic':
            check_stop(d.get('stop_reason'))
            text = ''.join(c['text'] for c in d['content'] if c['type']=='text')
        elif kind == 'responses':
            check_stop(d.get('status'))
            text = d.get('output_text') or ''.join(c['text'] for a in d['output']
                if a['type']=='message' for c in a['content'] if c['type']=='output_text')
        else:
            c = d['choices'][0]
            check_stop(c.get('finish_reason'))
            text = c['message']['content']
        if isinstance(text,str) and text.strip():
            return text
    except (KeyError,TypeError,IndexError,AttributeError):
        pass
    raise ValueError('缺少译文，请核对协议 · Missing response text')

def read_stream(kind, events):
    parts = []
    complete = False
    for obj in events:
        if not isinstance(obj,dict) or obj.get('error'):
            raise ValueError('流式接口错误 · Stream error')
        event = obj.get('type')
        if event in ('error','response.failed','response.incomplete'):
            raise ValueError('生成未完成 · Generation incomplete')
        if kind == 'gemini':
            if obj.get('promptFeedback',{}).get('blockReason'):
                raise ValueError('输入被拦截 · Prompt blocked')
            for c in obj.get('candidates',[])[:1]:
                parts.append(gemini_text(c))
                complete |= bool(c.get('finishReason'))
        elif kind == 'anthropic':
            delta = obj.get('delta',{})
            if delta.get('type')=='text_delta':
                parts.append(delta['text'])
            check_stop(delta.get('stop_reason'))
            complete |= event == 'message_stop'
        elif kind == 'responses':
            if event == 'response.output_text.delta':
                parts.append(obj['delta'])
            if event == 'response.completed':
                check_stop(obj.get('response',{}).get('status'))
                complete = True
        else:
            for c in obj.get('choices',[])[:1]:
                check_stop(c.get('finish_reason'))
                parts.append(c.get('delta',{}).get('content') or '')
                complete |= c.get('finish_reason')=='stop'
            complete |= event=='[DONE]'
    if not complete or not any(parts):
        raise ValueError('流式响应中断或为空 · Incomplete stream')
    return ''.join(parts)
