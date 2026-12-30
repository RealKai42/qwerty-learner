# 德语读音

词典发音服务没有的德语单词，读这里的文件。`src/utils/spokenWord.ts` 决定读什么、文件叫什么名字：大写字母、空格和变音字母写成下划线加编号，所以 “der Tisch” 是 `der_w_2cisch.mp3`。

用 [Piper](https://github.com/OHF-Voice/piper1-gpl) 1.9.3 和 [de_DE-thorsten-medium](https://huggingface.co/rhasspy/piper-voices/tree/main/de/de_DE/thorsten/medium) 音色合成，22.05 kHz 单声道 MP3，32 kbps。录音来自 [Thorsten-Voice](https://github.com/thorstenMueller/Thorsten-Voice)，按 CC0 发布。

加了德语单词以后，给服务读不出的词补上文件；没有文件的词用系统语音读。
