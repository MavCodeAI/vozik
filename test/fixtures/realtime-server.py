"""Loopback-only synthetic protocol server; never calls an ASR model."""
import asyncio, json, base64
from websockets.asyncio.server import serve

async def handle(ws):
    await ws.send(json.dumps({'type':'session.created'}))
    update=json.loads(await ws.recv())
    assert update['type']=='session.update'
    assert update['session']['audio']['input']['format']['rate']==24000
    await ws.send(json.dumps({'type':'session.updated'}))
    n=0
    async for message in ws:
        event=json.loads(message)
        if event['type']=='input_audio_buffer.append':
            raw=base64.b64decode(event['audio'], validate=True)
            assert len(raw)==4800
            n+=1
            if n==1:
                await ws.send(json.dumps({'type':'conversation.item.input_audio_transcription.delta','item_id':'synthetic-1','delta':'سلام'}))
        elif event['type']=='input_audio_buffer.commit':
            assert n==2
            await ws.send(json.dumps({'type':'input_audio_buffer.committed','item_id':'synthetic-1'}))
            await ws.send(json.dumps({'type':'conversation.item.input_audio_transcription.completed','item_id':'synthetic-1','transcript':'سلامونه'}))

async def main():
    async with serve(handle,'127.0.0.1',0) as server:
        print(server.sockets[0].getsockname()[1],flush=True)
        await asyncio.Future()

asyncio.run(main())
