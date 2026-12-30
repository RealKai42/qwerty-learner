# 法语读音

词典发音服务没有的法语单词，读这里的文件，名词连冠词一起读。文件名的规则见 `src/utils/spokenWord.ts` 和 [德语读音](../de/README.md)。

用 [Piper](https://github.com/OHF-Voice/piper1-gpl) 1.9.3 和 [fr_FR-siwis-medium](https://huggingface.co/rhasspy/piper-voices/tree/main/fr/fr_FR/siwis/medium) 音色合成，22.05 kHz 单声道 MP3，32 kbps。音色用 [SIWIS French Speech Synthesis Database](https://datashare.is.ed.ac.uk/handle/10283/2353) 训练，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。

加了法语单词以后，给服务读不出的词补上文件；没有文件的词用系统语音读。
