#include <bits/stdc++.h>
using namespace std;

int main() {
    int N, minX, minY, minZ;
    cin >> N >> minX >> minY >> minZ;
    int cnt = 0, firstX = -1, lastX = -1;
    for (int x = minX; x <= N / 5; ++x) {
        for (int y = minY; y <= N - x - minZ; ++y) {
            int z = N - x - y;
            if (z % 3 != 0) continue;
            if (5 * x + 3 * y + z / 3 == N) {
                if (cnt == 0) firstX = x;
                lastX = x;
                cnt++;
            }
        }
    }
    if (cnt == 0) cout << "0\n";
    else cout << cnt << ' ' << firstX << ' ' << lastX << '\n';
    return 0;
}
