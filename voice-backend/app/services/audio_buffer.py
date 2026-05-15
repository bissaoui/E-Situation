from dataclasses import dataclass, field


@dataclass
class PcmAudioBuffer:
    sample_rate: int
    channels: int = 1
    bytes_per_sample: int = 2
    _data: bytearray = field(default_factory=bytearray)

    def append(self, chunk: bytes) -> None:
        if chunk:
            self._data.extend(chunk)

    def clear(self) -> None:
        self._data.clear()

    @property
    def byte_count(self) -> int:
        return len(self._data)

    @property
    def duration_ms(self) -> int:
        bytes_per_second = self.sample_rate * self.channels * self.bytes_per_sample
        if bytes_per_second <= 0:
            return 0
        return int((len(self._data) / bytes_per_second) * 1000)

    def snapshot(self, max_seconds: int | None = None) -> bytes:
        if max_seconds is None:
            return bytes(self._data)

        max_bytes = self.sample_rate * self.channels * self.bytes_per_sample * max_seconds
        return bytes(self._data[-max_bytes:])
