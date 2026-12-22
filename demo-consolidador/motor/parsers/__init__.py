from motor.parsers.norte import ParserNorte
from motor.parsers.antioquia import ParserAntioquia
from motor.parsers.pacifico import ParserPacifico
from motor.parsers.centro import ParserCentro
from motor.parsers.llanos import ParserLlanos

PARSERS = {
    "Norte": ParserNorte(),
    "Antioquia": ParserAntioquia(),
    "Pacifico": ParserPacifico(),
    "Centro": ParserCentro(),
    "Llanos": ParserLlanos(),
}
