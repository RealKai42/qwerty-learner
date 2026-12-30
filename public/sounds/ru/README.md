# 俄语读音

词典发音服务没有的俄语单词，读这里的文件。文件名的规则见 `src/utils/spokenWord.ts` 和 [德语读音](../de/README.md)。

用 [Piper](https://github.com/OHF-Voice/piper1-gpl) 和 [dmitri](https://huggingface.co/rhasspy/piper-voices/tree/main/ru/ru_RU/dmitri/medium)、[denis](https://huggingface.co/rhasspy/piper-voices/tree/main/ru/ru_RU/denis/medium) 两个音色合成，22.05 kHz 单声道 MP3，32 kbps。两个音色的录音都按 CC0 发布。每个词合成几遍，用语音识别挑读得最清楚的一遍；读不清楚的（гордо、мультфильм）不放文件。

合成时按词典里标的重音读。写法和读音不一样的词，例如「нарочно」「свитер」，按实际的读音写给合成器。

加了俄语单词以后，给服务读不出的词补上文件；没有文件的词用系统语音读。
