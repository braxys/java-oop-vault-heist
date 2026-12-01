class Pegawai {
    protected String nama;
    protected String jabatan;

    public Pegawai(String nama, String jabatan) {
        this.nama = nama;
        this.jabatan = jabatan;
    }

    public String getInfo() {
        return nama + " - " + jabatan;
    }
}
