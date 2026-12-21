import os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "zber"))
from gk_ocr import pravy, stredny, Nesedi

class Texty(unittest.TestCase):
    def test_pravy(self):
        self.assertEqual(pravy(["17:00", "18:00 moleben pred Narod.", "od 18:15 svätá spoveď"]), [("17:00", "sv. liturgia"), ("18:00", "moleben pred Narod."), ("18:15", "sv. spoveď")])
        self.assertEqual(pravy(["sv. spoveď od 17:30", "18:00", "19:00 veľká", "večiereň s lítiou"]), [("17:30", "sv. spoveď"), ("18:00", "sv. liturgia"), ("19:00", "veľká večiereň s lítiou")])
        self.assertEqual(pravy(["16:00 – 17:00 sv. spoveď", "17:00 (csl.)"]), [("16:00", "sv. spoveď (do 17:00)"), ("17:00", "sv. liturgia (csl.)")])
        with self.assertRaises(Nesedi): pravy(["1 0 . 30"])
    def test_umysly_sa_zahodia(self):
        for t in ["+ Ján (Skúšobný), s panychídou o 17:00", "* Mária s rodinou o 8:00", "Anna (za zdravie) 17:00", "Svätý mučeník Bonifác."]: self.assertEqual(stredny([t]), [])
        self.assertEqual(stredny(["Sobáš Jána a Márie o 15:00", "Koncert Dialógy o 19:00."]), [("15:00", "sobáš", None), ("19:00", "koncert Dialógy", None)])
    def test_ine_miesta(self):
        self.assertEqual(stredny(["Sv. liturgia v Kaplnke sv. Ondreja v Novom Meste", "nad Váhom o 17:30 hod. (s myrovaním)"]), [("17:30", "sv. liturgia", "Nové Mesto nad Váhom")])
        self.assertEqual(stredny(["16:00 sv. liturgia v Považskej Bystrici"]), [("16:00", "sv. liturgia", "Považská Bystrica")])

if __name__ == "__main__": unittest.main()
