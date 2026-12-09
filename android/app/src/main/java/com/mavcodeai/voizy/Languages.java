package com.mavcodeai.voizy;
final class Languages {
    static final String[] LABELS={"پښتو","دری","اردو","العربية","English"};
    static final String[] TAGS={"ps-AF","fa-AF","ur-PK","ar","en-US"};
    static String tag(int index){if(index<0||index>=TAGS.length)throw new IllegalArgumentException("Language index");return TAGS[index];}
}
